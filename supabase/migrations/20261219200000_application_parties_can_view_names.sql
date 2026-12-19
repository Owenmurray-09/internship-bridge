-- Let an employer and a student see each other's basic user row (name) when the
-- student has applied to one of the employer's internships. Before this, employers
-- saw applicants only by email, and students saw feedback comments without the
-- employer's name.
-- SECURITY DEFINER so the lookup does not re-enter users/applications RLS (avoids recursion).
CREATE OR REPLACE FUNCTION public.shares_application_with(target_user_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.applications a
    JOIN public.student_profiles sp ON sp.id = a.student_id
    JOIN public.internships i ON i.id = a.internship_id
    JOIN public.company_profiles cp ON cp.id = i.company_id
    WHERE (cp.user_id = auth.uid() AND sp.user_id = target_user_id)
       OR (sp.user_id = auth.uid() AND cp.user_id = target_user_id)
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

DROP POLICY IF EXISTS "Application parties can view each other" ON public.users;
CREATE POLICY "Application parties can view each other" ON public.users
  FOR SELECT USING (public.shares_application_with(id));
