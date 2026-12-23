-- NAGAR360 – Intelligent Spatial Infrastructure for Smarter Cities
-- PostgreSQL + PostGIS Production Reference Schema (Pilot: Patna, Bihar)

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Roles
CREATE TABLE roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(40) UNIQUE NOT NULL, -- admin, citizen, field_staff, supervisor
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Departments
CREATE TABLE departments (
  id SERIAL PRIMARY KEY,
  code VARCHAR(24) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  head_name VARCHAR(120),
  contact_email VARCHAR(160),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Users
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(180) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(140) NOT NULL,
  phone VARCHAR(24),
  role_id INTEGER REFERENCES roles(id) NOT NULL,
  department_id INTEGER REFERENCES departments(id),
  ward_number INTEGER,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Citizens
CREATE TABLE citizens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  address TEXT,
  preferred_language VARCHAR(20) DEFAULT 'en',
  ward_number INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Ward Boundaries (Spatial Polygons)
CREATE TABLE ward_boundaries (
  id SERIAL PRIMARY KEY,
  ward_number INTEGER UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  zone VARCHAR(80),
  population INTEGER,
  boundary GEOMETRY(Polygon, 4326) NOT NULL,
  center GEOMETRY(Point, 4326) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_ward_boundaries_geom ON ward_boundaries USING GIST (boundary);

-- 6. GIS Locations
CREATE TABLE gis_locations (
  id SERIAL PRIMARY KEY,
  label VARCHAR(160) NOT NULL,
  location_type VARCHAR(60) NOT NULL, -- landmark, junction, sump_house, collection_point
  ward_number INTEGER REFERENCES ward_boundaries(ward_number),
  geom GEOMETRY(Point, 4326) NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb
);
CREATE INDEX idx_gis_locations_geom ON gis_locations USING GIST (geom);

-- 7. Complaint Categories
CREATE TABLE complaint_categories (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(40) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  default_department_id INTEGER REFERENCES departments(id),
  sla_hours INTEGER DEFAULT 48
);

-- 8. Complaints
CREATE TABLE complaints (
  id VARCHAR(24) PRIMARY KEY, -- e.g. NGR-2026-1042
  citizen_id UUID REFERENCES citizens(id),
  category_id INTEGER REFERENCES complaint_categories(id) NOT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  ward_number INTEGER REFERENCES ward_boundaries(ward_number),
  address_text VARCHAR(240),
  location GEOMETRY(Point, 4326) NOT NULL,
  priority VARCHAR(20) CHECK (priority IN ('Critical', 'High', 'Medium', 'Low')) DEFAULT 'Medium',
  status VARCHAR(24) CHECK (status IN ('Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved', 'Rejected')) DEFAULT 'Submitted',
  department_id INTEGER REFERENCES departments(id),
  assigned_staff_id UUID,
  citizen_rating SMALLINT CHECK (citizen_rating BETWEEN 1 AND 5),
  citizen_feedback TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);
CREATE INDEX idx_complaints_location ON complaints USING GIST (location);
CREATE INDEX idx_complaints_status_ward ON complaints (status, ward_number);

-- 9. Complaint Images
CREATE TABLE complaint_images (
  id SERIAL PRIMARY KEY,
  complaint_id VARCHAR(24) REFERENCES complaints(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  image_type VARCHAR(24) CHECK (image_type IN ('report', 'before', 'after', 'verification')) DEFAULT 'report',
  uploaded_by UUID REFERENCES users(id),
  uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Field Staff
CREATE TABLE field_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  employee_code VARCHAR(32) UNIQUE NOT NULL,
  designation VARCHAR(100) NOT NULL,
  team_name VARCHAR(100),
  duty_status VARCHAR(24) CHECK (duty_status IN ('On Duty', 'Idle', 'Off Duty', 'On Leave')) DEFAULT 'On Duty',
  current_location GEOMETRY(Point, 4326),
  last_ping_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_field_staff_location ON field_staff USING GIST (current_location);

-- 11. Field Tasks
CREATE TABLE field_tasks (
  id VARCHAR(24) PRIMARY KEY,
  complaint_id VARCHAR(24) REFERENCES complaints(id),
  assigned_to UUID REFERENCES field_staff(id) NOT NULL,
  title VARCHAR(180) NOT NULL,
  ward_number INTEGER REFERENCES ward_boundaries(ward_number),
  location GEOMETRY(Point, 4326),
  priority VARCHAR(20) CHECK (priority IN ('Critical', 'High', 'Medium', 'Low')) DEFAULT 'Medium',
  status VARCHAR(24) CHECK (status IN ('Pending', 'In Progress', 'Completed', 'Verified')) DEFAULT 'Pending',
  due_at TIMESTAMPTZ,
  completion_notes TEXT,
  before_image_url TEXT,
  after_image_url TEXT,
  verified_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. Attendance
CREATE TABLE attendance (
  id SERIAL PRIMARY KEY,
  staff_id UUID REFERENCES field_staff(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  check_in_at TIMESTAMPTZ,
  check_out_at TIMESTAMPTZ,
  status VARCHAR(20) CHECK (status IN ('Present', 'Absent', 'On Leave')) DEFAULT 'Present',
  UNIQUE (staff_id, attendance_date)
);

-- 13. Vehicles (Waste Fleet)
CREATE TABLE vehicles (
  id VARCHAR(24) PRIMARY KEY, -- e.g. BR-01-5678
  vehicle_type VARCHAR(60) NOT NULL,
  driver_name VARCHAR(120),
  driver_phone VARCHAR(24),
  assigned_ward INTEGER REFERENCES ward_boundaries(ward_number),
  status VARCHAR(24) CHECK (status IN ('On Route', 'Collecting Waste', 'Idle', 'Maintenance')) DEFAULT 'Idle',
  route_progress_pct SMALLINT CHECK (route_progress_pct BETWEEN 0 AND 100) DEFAULT 0,
  eta_minutes INTEGER DEFAULT 0,
  current_location GEOMETRY(Point, 4326),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. Waste Collection Logs
CREATE TABLE waste_collection (
  id SERIAL PRIMARY KEY,
  ward_number INTEGER REFERENCES ward_boundaries(ward_number),
  vehicle_id VARCHAR(24) REFERENCES vehicles(id),
  collection_point_name VARCHAR(160),
  location GEOMETRY(Point, 4326),
  status VARCHAR(24) CHECK (status IN ('Collected', 'Pending', 'Missed', 'Hotspot')) DEFAULT 'Pending',
  tons_collected NUMERIC(8,2) DEFAULT 0,
  target_tons NUMERIC(8,2) DEFAULT 0,
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

-- 15. Infrastructure Assets
CREATE TABLE infrastructure_assets (
  id VARCHAR(32) PRIMARY KEY,
  asset_type VARCHAR(40) CHECK (asset_type IN ('Road', 'Drainage', 'Streetlight', 'Bridge', 'Public Asset')) NOT NULL,
  name VARCHAR(180) NOT NULL,
  ward_number INTEGER REFERENCES ward_boundaries(ward_number),
  status VARCHAR(24) CHECK (status IN ('Operational', 'Under Maintenance', 'Out of Service')) DEFAULT 'Operational',
  condition_note TEXT,
  location GEOMETRY(Point, 4326) NOT NULL,
  last_inspected_at TIMESTAMPTZ
);

-- 16. Contractors
CREATE TABLE contractors (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  registration_code VARCHAR(60) UNIQUE,
  contact_person VARCHAR(120),
  phone VARCHAR(24),
  email VARCHAR(160)
);

-- 17. Projects
CREATE TABLE projects (
  id VARCHAR(24) PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  department_id INTEGER REFERENCES departments(id),
  contractor_id INTEGER REFERENCES contractors(id),
  ward_number INTEGER REFERENCES ward_boundaries(ward_number),
  location_label VARCHAR(160),
  location GEOMETRY(Point, 4326),
  budget_cr NUMERIC(10,2) NOT NULL,
  utilized_cr NUMERIC(10,2) DEFAULT 0,
  progress_pct SMALLINT CHECK (progress_pct BETWEEN 0 AND 100) DEFAULT 0,
  start_date DATE,
  deadline DATE,
  status VARCHAR(24) CHECK (status IN ('On Track', 'Delayed', 'In Progress', 'Completed', 'Upcoming')) DEFAULT 'Upcoming',
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 18. Project Milestones
CREATE TABLE project_milestones (
  id SERIAL PRIMARY KEY,
  project_id VARCHAR(24) REFERENCES projects(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  due_date DATE NOT NULL,
  is_completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMPTZ
);

-- 19. Notifications & Alerts
CREATE TABLE notifications (
  id VARCHAR(24) PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  severity VARCHAR(20) CHECK (severity IN ('Critical', 'Important', 'Info', 'Resolved')) DEFAULT 'Info',
  category VARCHAR(60) DEFAULT 'General',
  ward_number INTEGER REFERENCES ward_boundaries(ward_number),
  location GEOMETRY(Point, 4326),
  target_audience VARCHAR(40) DEFAULT 'all', -- all, citizens, field_staff, admin
  scheduled_for TIMESTAMPTZ,
  is_resolved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 20. Reports & Activity Logs
CREATE TABLE reports (
  id SERIAL PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  report_type VARCHAR(60) NOT NULL,
  format VARCHAR(16) CHECK (format IN ('PDF', 'CSV', 'XLSX')) NOT NULL,
  generated_by UUID REFERENCES users(id),
  filters JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE activity_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID REFERENCES users(id),
  actor_name VARCHAR(140),
  action VARCHAR(120) NOT NULL,
  entity_type VARCHAR(60),
  entity_id VARCHAR(60),
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
