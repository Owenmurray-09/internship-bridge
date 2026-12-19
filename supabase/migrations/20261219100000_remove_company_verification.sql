-- Remove company verification. It was never exposed in the app, and it hid company
-- names from students (unverified employers showed up as "Internship title — " with no company).
-- Now any signed-in user can see company profiles.
DROP POLICY IF EXISTS "Anyone can view verified company profiles" ON public.company_profiles;

DROP POLICY IF EXISTS "Signed-in users can view company profiles" ON public.company_profiles;
CREATE POLICY "Signed-in users can view company profiles" ON public.company_profiles
  FOR SELECT USING (auth.uid() IS NOT NULL);

ALTER TABLE public.company_profiles DROP COLUMN IF EXISTS verified;
