-- ============================================================================
-- Reference Departments for Christ College of Engineering (CCE)
-- Safe for both local and production migrations.
-- ============================================================================

INSERT INTO public.departments (code, name, kind) VALUES
  ('CSE', 'Computer Science & Engineering', 'academic'),
  ('ECE', 'Electronics & Communication Engineering', 'academic'),
  ('EEE', 'Electrical & Electronics Engineering', 'academic'),
  ('ME', 'Mechanical Engineering', 'academic'),
  ('CE', 'Civil Engineering', 'academic'),
  ('BSH', 'Basic Sciences & Humanities', 'academic'),
  ('MAINT', 'Campus Maintenance & Facilities', 'facility'),
  ('IT', 'Campus IT & Wi-Fi Support', 'facility')
ON CONFLICT (code) DO NOTHING;
