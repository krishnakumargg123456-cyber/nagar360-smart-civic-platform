-- NAGAR360 Sample Seed Data (Illustrative Pilot Context: Patna, Bihar)

INSERT INTO roles (name, description) VALUES
  ('admin', 'Municipal Administrator with full spatial & operations access'),
  ('citizen', 'Patna resident submitting and tracking civic issues'),
  ('field_staff', 'On-ground inspection and resolution team member')
ON CONFLICT (name) DO NOTHING;

INSERT INTO departments (code, name, head_name, contact_email) VALUES
  ('PWD', 'Public Works Department', 'Er. Arvind Kumar', 'pwd@nagar360.in'),
  ('WASTE', 'Solid Waste Management', 'Dr. Sunita Verma', 'waste@nagar360.in'),
  ('WATER', 'Water & Drainage Cell', 'Er. Rajesh Prasad', 'drainage@nagar360.in'),
  ('ELEC', 'Electrical & Streetlights', 'Er. Manoj Tiwari', 'electrical@nagar360.in'),
  ('URBAN', 'Urban Development & Parks', 'Ms. Kavita Singh', 'urban@nagar360.in')
ON CONFLICT (code) DO NOTHING;

INSERT INTO ward_boundaries (ward_number, name, zone, population, boundary, center) VALUES
  (1, 'Gandhi Maidan Central', 'Central Zone', 42500, ST_GeomFromText('POLYGON((85.134 25.612,85.154 25.612,85.154 25.627,85.134 25.627,85.134 25.612))', 4326), ST_SetSRID(ST_MakePoint(85.144, 25.619), 4326)),
  (9, 'Fraser Road & Dak Bungalow', 'Central Zone', 38200, ST_GeomFromText('POLYGON((85.128 25.603,85.146 25.603,85.146 25.614,85.128 25.614,85.128 25.603))', 4326), ST_SetSRID(ST_MakePoint(85.137, 25.608), 4326)),
  (12, 'East Boring Road', 'West Zone', 45100, ST_GeomFromText('POLYGON((85.105 25.608,85.128 25.608,85.128 25.625,85.105 25.625,85.105 25.608))', 4326), ST_SetSRID(ST_MakePoint(85.117, 25.616), 4326)),
  (14, 'Kankarbagh Main', 'South Zone', 62800, ST_GeomFromText('POLYGON((85.142 25.588,85.172 25.588,85.172 25.606,85.142 25.606,85.142 25.588))', 4326), ST_SetSRID(ST_MakePoint(85.157, 25.597), 4326)),
  (18, 'Bailey Road & Rajbansi Nagar', 'West Zone', 51400, ST_GeomFromText('POLYGON((85.085 25.599,85.112 25.599,85.112 25.616,85.085 25.616,85.085 25.599))', 4326), ST_SetSRID(ST_MakePoint(85.098, 25.607), 4326))
ON CONFLICT (ward_number) DO NOTHING;

INSERT INTO complaint_categories (slug, name, default_department_id, sla_hours) VALUES
  ('waterlogging', 'Waterlogging', (SELECT id FROM departments WHERE code = 'WATER'), 12),
  ('drainage', 'Drainage Problems', (SELECT id FROM departments WHERE code = 'WATER'), 24),
  ('waste', 'Garbage Overflow', (SELECT id FROM departments WHERE code = 'WASTE'), 16),
  ('road', 'Road Damage', (SELECT id FROM departments WHERE code = 'PWD'), 72),
  ('streetlight', 'Streetlight Failure', (SELECT id FROM departments WHERE code = 'ELEC'), 36),
  ('infrastructure', 'Public Infrastructure', (SELECT id FROM departments WHERE code = 'URBAN'), 96)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO contractors (name, registration_code, contact_person, phone, email) VALUES
  ('Bihar Urban Infra Ltd.', 'BR-INFRA-2041', 'Vikash Sinha', '9835011220', 'contact@biharurbaninfra.in'),
  ('Ganga Civic Works Pvt. Ltd.', 'BR-CIVIL-1182', 'Ramesh Jha', '9835022331', 'projects@gangacivic.in'),
  ('Patna Green Tech Services', 'BR-GREEN-3094', 'Alok Narayan', '9835033442', 'ops@patnagreentech.in')
ON CONFLICT (registration_code) DO NOTHING;

INSERT INTO vehicles (id, vehicle_type, driver_name, driver_phone, assigned_ward, status, route_progress_pct, eta_minutes, current_location) VALUES
  ('BR-01-5678', 'Compactor Truck', 'Raju Prasad', '9431011101', 14, 'On Route', 72, 12, ST_SetSRID(ST_MakePoint(85.158, 25.598), 4326)),
  ('BR-01-5679', 'Tipper Van', 'Dinesh Yadav', '9431011102', 12, 'Collecting Waste', 58, 18, ST_SetSRID(ST_MakePoint(85.119, 25.614), 4326)),
  ('BR-01-5680', 'Compactor Truck', 'Santosh Kumar', '9431011103', 1, 'On Route', 84, 8, ST_SetSRID(ST_MakePoint(85.145, 25.619), 4326)),
  ('BR-01-5681', 'E-Cart Collector', 'Babloo Paswan', '9431011104', 9, 'Idle', 100, 0, ST_SetSRID(ST_MakePoint(85.136, 25.609), 4326))
ON CONFLICT (id) DO NOTHING;
