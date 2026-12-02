-- ============================================================================
-- Phase 1: Core Auth, Roles, College Domain Enforcement, Audit Log & RLS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. Enums
CREATE TYPE public.app_role AS ENUM (
  'student',
  'faculty',
  'department_staff',
  'hod',
  'admin'
);

CREATE TYPE public.role_request_status AS ENUM (
  'pending',
  'approved',
  'rejected'
);

-- 2. Configuration table (institutional domains stored WITHOUT '@')
CREATE TABLE public.app_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.app_config (key, value, description) VALUES
  ('allowed_email_domains', '["cce.edu.in"]'::jsonb, 'Allowed institutional email domains (without @)'),
  ('feedback_min_batch_size', '5'::jsonb, 'Minimum responses required before faculty can view feedback batch'),
  ('data_retention_days', '365'::jsonb, 'Days to retain old operational records before purge'),
  ('resolved_photo_retention_days', '90'::jsonb, 'Days to retain photos of resolved issues before cleanup'),
  ('privacy_notice_version', '"1.0"'::jsonb, 'Current DPDP Act privacy notice version');

-- 3. Departments
CREATE TABLE public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'academic' CHECK (kind IN ('academic', 'facility')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. User Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role public.app_role NOT NULL DEFAULT 'student',
  department_id UUID REFERENCES public.departments(id),
  is_active BOOLEAN NOT NULL DEFAULT true,
  dpdp_consent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX profiles_role_idx ON public.profiles (role);
CREATE INDEX profiles_department_idx ON public.profiles (department_id);

-- 5. Role Requests (faculty, department_staff, hod)
CREATE TABLE public.role_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_role public.app_role NOT NULL CHECK (requested_role IN ('faculty', 'department_staff', 'hod')),
  department_id UUID NOT NULL REFERENCES public.departments(id),
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 5),
  status public.role_request_status NOT NULL DEFAULT 'pending',
  reviewed_by UUID REFERENCES public.profiles(id),
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX role_requests_one_pending_per_user
  ON public.role_requests (user_id)
  WHERE status = 'pending';

-- 6. Immutable Audit Log
CREATE TABLE public.audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id),
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id UUID,
  reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX audit_log_created_at_idx ON public.audit_log (created_at DESC);

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is immutable and cannot be updated or deleted';
END;
$$;

CREATE TRIGGER trg_audit_log_immutable
  BEFORE UPDATE OR DELETE ON public.audit_log
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- 7. Helper Functions (SECURITY DEFINER with safe search_path)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_user_department_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT department_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT role = 'admin' AND is_active FROM public.profiles WHERE id = auth.uid()), false);
$$;

CREATE OR REPLACE FUNCTION public.is_email_domain_allowed(p_email TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(trim(COALESCE(p_email, '')));
  v_at_pos INT;
  v_domain TEXT;
  v_domains JSONB;
BEGIN
  v_at_pos := position('@' IN v_email);
  IF v_at_pos <= 1 OR position('@' IN substr(v_email, v_at_pos + 1)) > 0 THEN
    RETURN false;
  END IF;

  v_domain := substr(v_email, v_at_pos + 1);
  IF v_domain = '' THEN
    RETURN false;
  END IF;

  SELECT value INTO v_domains
  FROM public.app_config
  WHERE key = 'allowed_email_domains';

  IF v_domains IS NULL OR jsonb_typeof(v_domains) <> 'array' THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM jsonb_array_elements_text(v_domains) AS allowed(d)
    WHERE lower(trim(ltrim(allowed.d, '@'))) = v_domain
  );
END;
$$;

-- 8. Institutional Email Domain Enforcement Trigger on auth.users
CREATE OR REPLACE FUNCTION public.enforce_college_email_domain()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_local_seed BOOLEAN := false;
BEGIN
  IF public.is_email_domain_allowed(NEW.email) THEN
    RETURN NEW;
  END IF;

  -- Local-development-only seed bypass.
  -- Requires postgres/supabase_admin AND explicit transaction-local GUC set only in local seed.sql
  -- AND private/loopback network socket. Normal Auth sign-ups (supabase_auth_admin) never match this.
  v_is_local_seed :=
    current_user IN ('postgres', 'supabase_admin')
    AND current_setting('swaram.local_seed_bypass', true) = 'local_only'
    AND (
      inet_server_addr() IS NULL
      OR inet_server_addr() << inet '127.0.0.0/8'
      OR inet_server_addr() << inet '10.0.0.0/8'
      OR inet_server_addr() << inet '172.16.0.0/12'
      OR inet_server_addr() << inet '192.168.0.0/16'
      OR inet_server_addr() << inet '::1/128'
    );

  IF v_is_local_seed THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Sign-up is restricted to approved institutional email domains (e.g. @cce.edu.in).'
    USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER trg_enforce_college_email_domain
  BEFORE INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_college_email_domain();

-- 9. Auto-create Profile on New Auth User
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_role public.app_role := 'student';
  v_dept_id UUID := NULL;
  v_seed_role TEXT;
  v_seed_dept_code TEXT;
  v_consent_at TIMESTAMPTZ := NULL;
BEGIN
  v_full_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), '');
  IF v_full_name IS NULL THEN
    v_full_name := split_part(NEW.email, '@', 1);
  END IF;

  IF (NEW.raw_user_meta_data->>'dpdp_accepted')::boolean IS TRUE THEN
    v_consent_at := now();
  END IF;

  -- Only local seed.sql may pre-assign non-student roles or departments
  IF current_user IN ('postgres', 'supabase_admin')
     AND current_setting('swaram.local_seed_bypass', true) = 'local_only' THEN
    v_seed_role := NEW.raw_app_meta_data->>'seed_role';
    IF v_seed_role IN ('student', 'faculty', 'department_staff', 'hod', 'admin') THEN
      v_role := v_seed_role::public.app_role;
    END IF;

    v_seed_dept_code := NEW.raw_app_meta_data->>'seed_department_code';
    IF v_seed_dept_code IS NOT NULL THEN
      SELECT id INTO v_dept_id FROM public.departments WHERE code = v_seed_dept_code;
    END IF;
  ELSIF NULLIF(NEW.raw_user_meta_data->>'department_id', '') IS NOT NULL THEN
    BEGIN
      v_dept_id := (NEW.raw_user_meta_data->>'department_id')::UUID;
    EXCEPTION WHEN invalid_text_representation THEN
      v_dept_id := NULL;
    END;
  END IF;

  INSERT INTO public.profiles (id, full_name, email, role, department_id, dpdp_consent_at)
  VALUES (NEW.id, v_full_name, lower(NEW.email), v_role, v_dept_id, v_consent_at)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 10. Protect Sensitive Profile Columns from Self-Escalation
-- Intentionally SECURITY INVOKER so current_user stays 'authenticated'/'anon' for API clients.
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();

  IF current_setting('swaram.internal_rpc', true) = 'on' THEN
    RETURN NEW;
  END IF;

  IF (current_user IN ('authenticated', 'anon') OR COALESCE(auth.role(), '') IN ('authenticated', 'anon'))
     AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.department_id IS DISTINCT FROM OLD.department_id THEN
      RAISE EXCEPTION 'Only administrators may modify role, department, email, or active status.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_columns();

-- 11. Audited Admin RPC to Review Role Requests
CREATE OR REPLACE FUNCTION public.review_role_request(
  p_request_id UUID,
  p_decision public.role_request_status,
  p_note TEXT DEFAULT ''
)
RETURNS public.role_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.role_requests;
  v_clean_note TEXT := trim(COALESCE(p_note, ''));
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can review role requests.'
      USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected.'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_req
  FROM public.role_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Role request not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Role request has already been reviewed.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.role_requests
  SET
    status = p_decision,
    reviewed_by = auth.uid(),
    review_note = NULLIF(v_clean_note, ''),
    reviewed_at = now()
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  IF p_decision = 'approved' THEN
    PERFORM set_config('swaram.internal_rpc', 'on', true);
    UPDATE public.profiles
    SET
      role = v_req.requested_role,
      department_id = v_req.department_id
    WHERE id = v_req.user_id;
  END IF;

  INSERT INTO public.audit_log (actor_id, action, target_table, target_id, reason, metadata)
  VALUES (
    auth.uid(),
    'review_role_request_' || p_decision::text,
    'role_requests',
    p_request_id,
    COALESCE(NULLIF(v_clean_note, ''), p_decision::text),
    jsonb_build_object(
      'target_user_id', v_req.user_id,
      'requested_role', v_req.requested_role,
      'department_id', v_req.department_id
    )
  );

  RETURN v_req;
END;
$$;

-- 12. Enable RLS & Define Policies
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- app_config
CREATE POLICY app_config_read_public ON public.app_config
  FOR SELECT
  TO anon, authenticated
  USING (
    key IN ('allowed_email_domains', 'feedback_min_batch_size', 'privacy_notice_version')
    OR public.is_admin()
  );

CREATE POLICY app_config_admin_write ON public.app_config
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- departments
CREATE POLICY departments_read_all ON public.departments
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY departments_admin_write ON public.departments
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- profiles
CREATE POLICY profiles_select_policy ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.is_admin()
    OR (
      public.current_user_role() = 'hod'
      AND department_id = public.current_user_department_id()
    )
    OR (
      role IN ('faculty', 'hod')
      AND is_active = true
    )
  );

CREATE POLICY profiles_update_own_or_admin ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- role_requests
CREATE POLICY role_requests_select_policy ON public.role_requests
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_admin()
    OR (
      public.current_user_role() = 'hod'
      AND department_id = public.current_user_department_id()
    )
  );

CREATE POLICY role_requests_insert_own ON public.role_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'pending'
  );

-- audit_log (admin read-only; no client insert/update/delete)
CREATE POLICY audit_log_admin_select ON public.audit_log
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- Explicit grants
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.app_config, public.departments TO anon, authenticated;
GRANT ALL ON public.app_config, public.departments TO authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT ON public.role_requests TO authenticated;
GRANT SELECT ON public.audit_log TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_role_request(UUID, public.role_request_status, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_email_domain_allowed(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_department_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
