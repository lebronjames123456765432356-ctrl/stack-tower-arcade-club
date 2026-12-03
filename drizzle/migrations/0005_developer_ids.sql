CREATE OR REPLACE FUNCTION public.developer_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT user_id FROM public.user_roles WHERE role = 'admin' $$;
REVOKE EXECUTE ON FUNCTION public.developer_ids() FROM public;
GRANT EXECUTE ON FUNCTION public.developer_ids() TO anon, authenticated, service_role;