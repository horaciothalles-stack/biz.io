
-- Categories table
CREATE TABLE public.categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  type public.transaction_type NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, type, name)
);

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own categories" ON public.categories
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own categories" ON public.categories
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own categories" ON public.categories
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own categories" ON public.categories
  FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_categories_user_type ON public.categories(user_id, type);

-- Seed defaults for new users (extend handle_new_user)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (user_id, business_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'business_name', 'Minha Empresa'));

  INSERT INTO public.categories (user_id, name, type) VALUES
    (NEW.id, 'Procedimentos', 'income'),
    (NEW.id, 'Convênios', 'income'),
    (NEW.id, 'Outros', 'income'),
    (NEW.id, 'Aluguel', 'expense'),
    (NEW.id, 'Pro-labore', 'expense'),
    (NEW.id, 'Materiais', 'expense'),
    (NEW.id, 'Outros', 'expense');
  RETURN NEW;
END;
$function$;

-- Backfill for existing users who have no categories yet
INSERT INTO public.categories (user_id, name, type)
SELECT p.user_id, c.name, c.type::public.transaction_type
FROM public.profiles p
CROSS JOIN (VALUES
  ('Procedimentos', 'income'),
  ('Convênios', 'income'),
  ('Outros', 'income'),
  ('Aluguel', 'expense'),
  ('Pro-labore', 'expense'),
  ('Materiais', 'expense'),
  ('Outros', 'expense')
) AS c(name, type)
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories cat WHERE cat.user_id = p.user_id
)
ON CONFLICT DO NOTHING;
