REVOKE ALL ON public.profiles, public.budget_months, public.expenses, public.recurring_expenses FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles, public.budget_months, public.expenses, public.recurring_expenses TO authenticated;
GRANT ALL ON public.profiles, public.budget_months, public.expenses, public.recurring_expenses TO service_role;