-- ============================================================================
-- LOCAL DEVELOPMENT SEED ONLY
-- WARNING: NEVER APPLY THIS FILE TO PRODUCTION / CLOUD SUPABASE!
-- Demo credentials below are strictly for local Docker testing.
-- ============================================================================

BEGIN;

-- Transaction-scoped local seed bypass (only accepted by trigger over local socket/private net as postgres)
SELECT set_config('swaram.local_seed_bypass', 'local_only', true);

-- Helper block to seed local demo auth users cleanly across all 5 roles
DO $$
DECLARE
  v_users JSONB := '[
    {
      "id": "11111111-1111-4111-8111-111111111101",
      "email": "student.demo@cce.edu.in",
      "full_name": "Ananya Nair (Demo Student)",
      "role": "student",
      "dept": "CSE"
    },
    {
      "id": "11111111-1111-4111-8111-111111111102",
      "email": "student2.demo@cce.edu.in",
      "full_name": "Rahul Menon (Demo Student)",
      "role": "student",
      "dept": "ECE"
    },
    {
      "id": "11111111-1111-4111-8111-111111111103",
      "email": "faculty.demo@cce.edu.in",
      "full_name": "Dr. Priya Thomas (Demo Faculty)",
      "role": "faculty",
      "dept": "CSE"
    },
    {
      "id": "11111111-1111-4111-8111-111111111104",
      "email": "staff.demo@cce.edu.in",
      "full_name": "Suresh Kumar (Demo Maintenance Staff)",
      "role": "department_staff",
      "dept": "MAINT"
    },
    {
      "id": "11111111-1111-4111-8111-111111111105",
      "email": "hod.demo@cce.edu.in",
      "full_name": "Prof. Mathew Joseph (Demo HOD CSE)",
      "role": "hod",
      "dept": "CSE"
    },
    {
      "id": "11111111-1111-4111-8111-111111111106",
      "email": "admin.demo@cce.edu.in",
      "full_name": "CCE Management Admin (Demo)",
      "role": "admin",
      "dept": "CSE"
    }
  ]'::jsonb;
  v_item JSONB;
  v_pw_hash TEXT := extensions.crypt('SwaramLocal123!', extensions.gen_salt('bf'));
BEGIN
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_users)
  LOOP
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    )
    VALUES (
      '00000000-0000-0000-0000-000000000000',
      (v_item->>'id')::uuid,
      'authenticated',
      'authenticated',
      v_item->>'email',
      v_pw_hash,
      now(),
      jsonb_build_object(
        'provider', 'email',
        'providers', ARRAY['email'],
        'seed_role', v_item->>'role',
        'seed_department_code', v_item->>'dept'
      ),
      jsonb_build_object(
        'full_name', v_item->>'full_name',
        'dpdp_accepted', true
      ),
      now(),
      now(),
      '',
      '',
      '',
      ''
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    )
    VALUES (
      gen_random_uuid(),
      (v_item->>'id')::uuid,
      jsonb_build_object(
        'sub', v_item->>'id',
        'email', v_item->>'email'
      ),
      'email',
      v_item->>'id',
      now(),
      now(),
      now()
    )
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;

-- Seed one pending role request from Rahul Menon so Admin queue can be tested immediately
INSERT INTO public.role_requests (user_id, requested_role, department_id, reason, status)
SELECT
  '11111111-1111-4111-8111-111111111102'::uuid,
  'faculty'::public.app_role,
  d.id,
  'Joined ECE department as Assistant Professor (demo request)',
  'pending'::public.role_request_status
FROM public.departments d
WHERE d.code = 'ECE'
ON CONFLICT DO NOTHING;

COMMIT;
