-- Native customer-only connection credits. Additive; no checkout activation.
CREATE TABLE public.chef_connection_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 customer_id uuid NOT NULL REFERENCES auth.users(id),
 subject text NOT NULL CHECK (length(btrim(subject)) BETWEEN 3 AND 160),
 details text NOT NULL DEFAULT '' CHECK (length(details) <= 5000),
 status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chef_connection_requests_customer_idx ON public.chef_connection_requests(customer_id,created_at DESC);

CREATE TABLE public.chef_connection_purchases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES public.chef_connection_requests(id),
 amount_cents integer NOT NULL DEFAULT 500 CHECK (amount_cents = 500),
 currency text NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','review','refunded')),
 square_order_id text UNIQUE,
 square_payment_id text UNIQUE,
 verified_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (id,request_id),
 CHECK (status <> 'paid' OR (square_order_id IS NOT NULL AND square_payment_id IS NOT NULL AND verified_at IS NOT NULL))
);
CREATE INDEX chef_connection_purchases_request_idx ON public.chef_connection_purchases(request_id,status,created_at);

CREATE TABLE public.chef_connection_members (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES public.chef_connection_requests(id),
 purchase_id uuid NOT NULL,
 provider_id uuid NOT NULL REFERENCES public.provider_profiles(id),
 conversation_id uuid NOT NULL UNIQUE REFERENCES public.account_conversations(id),
 slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 4),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (purchase_id,request_id) REFERENCES public.chef_connection_purchases(id,request_id),
 UNIQUE (request_id,provider_id), -- a repeat conversation never consumes another credit
 UNIQUE (purchase_id,slot)       -- the database physically cannot allocate a fifth slot
);
CREATE INDEX chef_connection_members_provider_idx ON public.chef_connection_members(provider_id);

-- The server alone owns the ledger. No browser role can create paid entitlements.
ALTER TABLE public.chef_connection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chef_connection_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chef_connection_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chef_connection_requests,public.chef_connection_purchases,public.chef_connection_members FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.chef_connection_requests,public.chef_connection_purchases TO service_role;
GRANT SELECT,INSERT ON public.chef_connection_members TO service_role;

-- A single request lock serializes simultaneous clicks and avoids double spending.
-- The trusted server supplies the verified account ID, never a browser-supplied ID.
CREATE FUNCTION public.allocate_chef_connection(p_customer uuid,p_request uuid,p_provider uuid)
RETURNS TABLE(result text,conversation_id uuid,remaining integer)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE req public.chef_connection_requests%ROWTYPE;
        existing_member public.chef_connection_members%ROWTYPE;
        selected_purchase uuid;
        selected_slot smallint;
        new_conversation uuid;
BEGIN
 SELECT * INTO req FROM public.chef_connection_requests r
 WHERE r.id=p_request AND r.customer_id=p_customer FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Request not found' USING ERRCODE='42501'; END IF;
 IF req.status <> 'open' THEN RAISE EXCEPTION 'Request closed' USING ERRCODE='22023'; END IF;

 SELECT * INTO existing_member FROM public.chef_connection_members m WHERE m.request_id=p_request AND m.provider_id=p_provider;
 IF FOUND THEN
   result:='already_connected';conversation_id:=existing_member.conversation_id;
 ELSE
   -- No credit is used for a paused, unpublished, unlinkable or self-owned provider.
   PERFORM 1 FROM public.provider_profiles p WHERE p.id=p_provider AND p.status='active'
       AND NOT coalesce(p.owner_paused,false) AND p.account_id IS NOT NULL
       AND p.account_id <> p_customer AND (p.professional_type='chef' OR 'private-chef'=ANY(p.services)) FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Chef is not available for connections' USING ERRCODE='22023'; END IF;
   SELECT p.id,s.n::smallint INTO selected_purchase,selected_slot
   FROM public.chef_connection_purchases p CROSS JOIN generate_series(1,4) s(n)
   WHERE p.request_id=p_request AND p.status='paid' AND NOT EXISTS
     (SELECT 1 FROM public.chef_connection_members m WHERE m.purchase_id=p.id AND m.slot=s.n)
   ORDER BY p.created_at,p.id,s.n LIMIT 1 FOR UPDATE OF p;
   IF NOT FOUND THEN
     result:='purchase_required';conversation_id:=NULL;remaining:=0;RETURN NEXT;RETURN;
   END IF;
   INSERT INTO public.account_conversations(customer_id,provider_id,subject,lane)
   VALUES(p_customer,p_provider,req.subject,'food-service') RETURNING id INTO new_conversation;
   INSERT INTO public.chef_connection_members(request_id,purchase_id,provider_id,conversation_id,slot)
   VALUES(p_request,selected_purchase,p_provider,new_conversation,selected_slot);
   result:='connected';conversation_id:=new_conversation;
 END IF;
 SELECT count(*)::integer INTO remaining
 FROM public.chef_connection_purchases p CROSS JOIN generate_series(1,4) s(n)
 WHERE p.request_id=p_request AND p.status='paid' AND NOT EXISTS
 (SELECT 1 FROM public.chef_connection_members m WHERE m.purchase_id=p.id AND m.slot=s.n);
 RETURN NEXT;
END;
$$;
REVOKE ALL ON FUNCTION public.allocate_chef_connection(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.allocate_chef_connection(uuid,uuid,uuid) TO service_role;
