-- Categories are persisted on the existing request ledger; existing records remain chef requests.
ALTER TABLE public.chef_connection_requests ADD COLUMN category text NOT NULL DEFAULT 'private-chef' CHECK (category IN ('private-chef','catering','meal-prep','food-truck','experience','class','event-staffing','culinary-business'));
-- Keep the approved $5 chef purchase strictly scoped. Non-chef requests are private drafts until their payment rule and checkout are approved.
ALTER TABLE public.chef_connection_requests ADD CONSTRAINT chef_request_id_category_key UNIQUE (id,category);
ALTER TABLE public.chef_connection_purchases ADD COLUMN request_category text NOT NULL DEFAULT 'private-chef' CHECK (request_category='private-chef');
ALTER TABLE public.chef_connection_purchases ADD CONSTRAINT chef_purchase_category_fkey FOREIGN KEY (request_id,request_category) REFERENCES public.chef_connection_requests(id,category);
