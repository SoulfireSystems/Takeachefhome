CREATE UNIQUE INDEX talent_one_passport_per_account ON public.talent_profiles(account_id) WHERE account_id IS NOT NULL;
