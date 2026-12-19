-- Bridge is Lincoln-only: every new student or employer is linked to Lincoln School,
-- even if they sign up without going through the signup page.

CREATE OR REPLACE FUNCTION public.default_school_id()
RETURNS UUID AS $$
  SELECT id FROM public.schools WHERE slug = 'lincoln-school' AND active = true LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Before insert: default the user's school preference to Lincoln
CREATE OR REPLACE FUNCTION public.set_default_preferred_school()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role IN ('student', 'employer') AND NEW.preferred_school_id IS NULL THEN
    NEW.preferred_school_id := public.default_school_id();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS set_default_preferred_school ON public.users;
CREATE TRIGGER set_default_preferred_school
  BEFORE INSERT ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_default_preferred_school();

-- After insert: create the Lincoln membership (no-op if the signup page already did)
CREATE OR REPLACE FUNCTION public.link_new_user_to_default_school()
RETURNS TRIGGER AS $$
DECLARE
  school UUID := public.default_school_id();
BEGIN
  IF NEW.role IN ('student', 'employer') AND school IS NOT NULL THEN
    INSERT INTO public.school_memberships (user_id, school_id, is_primary)
    VALUES (NEW.id, school, true)
    ON CONFLICT (user_id, school_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS link_new_user_to_default_school ON public.users;
CREATE TRIGGER link_new_user_to_default_school
  AFTER INSERT ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.link_new_user_to_default_school();
