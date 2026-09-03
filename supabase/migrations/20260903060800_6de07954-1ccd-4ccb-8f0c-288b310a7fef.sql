CREATE TABLE public.split_sheets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.split_sheets TO authenticated;
GRANT ALL ON public.split_sheets TO service_role;
ALTER TABLE public.split_sheets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own split sheet" ON public.split_sheets FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER split_sheets_updated_at BEFORE UPDATE ON public.split_sheets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();