-- Employers mark an accepted internship as completed. Completion is final.
-- Status stays 'accepted' so existing policies (performance comments, resume access) keep working.
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITH TIME ZONE;

CREATE OR REPLACE FUNCTION public.enforce_application_completion()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.completed_at IS NOT NULL THEN
    -- Once completed, the completion date and status are locked
    IF NEW.completed_at IS DISTINCT FROM OLD.completed_at OR NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Completed internships cannot be changed';
    END IF;
  ELSIF NEW.completed_at IS NOT NULL AND NEW.status <> 'accepted' THEN
    RAISE EXCEPTION 'Only accepted applications can be marked completed';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS enforce_application_completion ON public.applications;
CREATE TRIGGER enforce_application_completion
  BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.enforce_application_completion();
