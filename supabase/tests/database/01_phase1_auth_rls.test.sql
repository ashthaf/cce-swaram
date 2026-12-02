BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT plan(12);

-- 1. Verify default institutional domain config is stored without '@'
SELECT is(
  (SELECT value FROM public.app_config WHERE key = 'allowed_email_domains'),
  '["cce.edu.in"]'::jsonb,
  'app_config stores allowed_email_domains without @'
);

-- 2. Verify non-college email is REJECTED for normal auth sign-ups (even locally)
SELECT throws_ok(
  $$
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, created_at, updated_at)
    VALUES (
      '00000000-0000-0000-0000-000000000000',
      '22222222-2222-4222-8222-222222222201',
      'authenticated',
      'authenticated',
      'outsider@gmail.com',
      'fakehash',
      now(),
      now()
    )
  $$,
  '23514',
  'Sign-up is restricted to approved institutional email domains (e.g. @cce.edu.in).',
  'Non-college email @gmail.com is rejected'
);

-- 3. Verify @cce.edu.in email is ACCEPTED and defaults role to student even if metadata attempts escalation
INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password, raw_user_meta_data, created_at, updated_at
)
VALUES (
  '00000000-0000-0000-0000-000000000000',
  '22222222-2222-4222-8222-222222222202',
  'authenticated',
  'authenticated',
  'new.student@cce.edu.in',
  'fakehash',
  '{"full_name": "New Student", "role": "admin", "dpdp_accepted": true}'::jsonb,
  now(),
  now()
);

SELECT is(
  (SELECT role::text FROM public.profiles WHERE id = '22222222-2222-4222-8222-222222222202'),
  'student',
  'Valid @cce.edu.in sign-up creates student profile and ignores client role metadata'
);

-- Switch to authenticated student1 (Ananya, CSE)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111101","role":"authenticated"}', true);

-- 4. Student can read own profile
SELECT is(
  (SELECT count(*)::int FROM public.profiles WHERE id = '11111111-1111-4111-8111-111111111101'),
  1,
  'Student can read their own profile'
);

-- 5. Student CANNOT read another student's profile (Rahul)
SELECT is(
  (SELECT count(*)::int FROM public.profiles WHERE id = '11111111-1111-4111-8111-111111111102'),
  0,
  'Student cannot read another student profile'
);

-- 6. Student CANNOT escalate own role via profile UPDATE
SELECT throws_ok(
  $$
    UPDATE public.profiles
    SET role = 'admin'
    WHERE id = '11111111-1111-4111-8111-111111111101'
  $$,
  '42501',
  'Only administrators may modify role, department, email, or active status.',
  'Student cannot self-escalate role in profiles'
);

-- 7. Student CANNOT read audit_log
SELECT is(
  (SELECT count(*)::int FROM public.audit_log),
  0,
  'Student cannot read audit_log rows'
);

-- 8. Student CANNOT call review_role_request
SELECT throws_ok(
  $$
    SELECT public.review_role_request(
      (SELECT id FROM public.role_requests WHERE user_id = '11111111-1111-4111-8111-111111111102' LIMIT 1),
      'approved',
      'Trying to self approve'
    )
  $$,
  '42501',
  'Only administrators can review role requests.',
  'Student cannot invoke review_role_request'
);

-- Switch to HOD (CSE)
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111105","role":"authenticated"}', true);

-- 9. CSE HOD cannot see ECE student's pending role request
SELECT is(
  (SELECT count(*)::int FROM public.role_requests WHERE user_id = '11111111-1111-4111-8111-111111111102'),
  0,
  'CSE HOD cannot see ECE role requests'
);

-- Switch to Admin
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111106","role":"authenticated"}', true);

-- 10. Admin approves Rahul's faculty role request -> role updates and audit_log gets recorded
SELECT lives_ok(
  $$
    SELECT public.review_role_request(
      (SELECT id FROM public.role_requests WHERE user_id = '11111111-1111-4111-8111-111111111102' AND status = 'pending' LIMIT 1),
      'approved',
      'Verified faculty appointment order'
    )
  $$,
  'Admin can approve pending role request'
);

SELECT is(
  (SELECT role::text FROM public.profiles WHERE id = '11111111-1111-4111-8111-111111111102'),
  'faculty',
  'Approved role request updates user profile role to faculty'
);

-- 12. Audit log is immutable even as postgres
RESET ROLE;
SELECT throws_ok(
  $$ DELETE FROM public.audit_log $$,
  'audit_log is immutable and cannot be updated or deleted',
  'audit_log prevents DELETE'
);

SELECT * FROM finish();
ROLLBACK;
