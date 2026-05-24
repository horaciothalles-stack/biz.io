
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

INSERT INTO public.profiles (user_id, business_name)
SELECT u.id, 'Bizio'
FROM auth.users u
LEFT JOIN public.profiles p ON p.user_id = u.id
WHERE p.id IS NULL;

INSERT INTO public.categories (user_id, name, type)
SELECT u.id, x.name, x.type::transaction_type
FROM auth.users u
CROSS JOIN (VALUES
  ('Procedimentos','income'),('Convênios','income'),('Outros','income'),
  ('Aluguel','expense'),('Pro-labore','expense'),('Materiais','expense'),('Outros','expense')
) AS x(name, type)
WHERE NOT EXISTS (SELECT 1 FROM public.categories c WHERE c.user_id = u.id)
ON CONFLICT (user_id, type, name) DO NOTHING;
