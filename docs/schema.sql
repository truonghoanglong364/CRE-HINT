-- Lược đồ CSDL CRE-HINT (19 bảng), sinh từ backend/database.js bằng backend/scripts/dump-schema.js.

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE,
  password TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('patient', 'doctor', 'receptionist')),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE patients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE NOT NULL,
  patient_code TEXT UNIQUE,
  date_of_birth TEXT,
  gender TEXT,
  phone TEXT,
  address TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE vitals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  weight REAL NOT NULL,
  systolic INTEGER NOT NULL,
  diastolic INTEGER NOT NULL,
  heart_rate INTEGER NOT NULL,
  spo2 INTEGER NOT NULL,
  dyspnea INTEGER NOT NULL DEFAULT 0,
  edema INTEGER NOT NULL DEFAULT 0,
  chest_pain INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP, visit_id INTEGER REFERENCES visits(id) ON DELETE SET NULL, recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL,
  doctor_id INTEGER,
  visit_date TEXT NOT NULL,
  specialty TEXT NOT NULL,
  reason TEXT NOT NULL,
  room TEXT,
  queue_number INTEGER,
  status TEXT NOT NULL DEFAULT 'registered'
        CHECK(status IN ('registered', 'waiting', 'called', 'in_progress', 'waiting_result', 'completed', 'absent')),
  exam_notes TEXT,
  test_instruction TEXT,
  result_due_at TEXT,
  result_method TEXT,
  result_text TEXT,
  prescription TEXT,
  follow_up_at TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  called_at DATETIME,
  started_at DATETIME,
  completed_at DATETIME, result_status TEXT NOT NULL DEFAULT 'draft', published_at DATETIME, result_version INTEGER NOT NULL DEFAULT 1, priority TEXT DEFAULT 'normal' CHECK(priority IN ('emergency', 'urgent', 'normal')), icd_code TEXT, icd_description TEXT, soap_subjective TEXT, soap_objective TEXT, soap_assessment TEXT, soap_plan TEXT, signed_at DATETIME, signature_hash TEXT,
  FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (doctor_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  read_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE hospital_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visit_id INTEGER NOT NULL,
  source_system TEXT NOT NULL,
  received_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  payload_json TEXT NOT NULL,
  validation_status TEXT NOT NULL DEFAULT 'valid',
  missing_fields TEXT,
  validation_errors TEXT,
  duplicate_check TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id) ON DELETE CASCADE
);

CREATE TABLE ai_support (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visit_id INTEGER NOT NULL,
  hospital_data_id INTEGER,
  input_summary TEXT NOT NULL,
  missing_data TEXT,
  diagnosis TEXT,
  lab_test TEXT,
  treatment TEXT,
  med_safety TEXT,
  review_status TEXT NOT NULL DEFAULT 'pending',
  doctor_feedback TEXT,
  confirmed_plan TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  reviewed_at DATETIME,
  FOREIGN KEY (visit_id) REFERENCES visits(id) ON DELETE CASCADE,
  FOREIGN KEY (hospital_data_id) REFERENCES hospital_data(id) ON DELETE SET NULL
);

CREATE TABLE ai_block_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ai_support_id INTEGER NOT NULL,
  block TEXT NOT NULL CHECK(block IN ('diagnosis', 'lab_test', 'treatment', 'med_safety')),
  decision TEXT NOT NULL CHECK(decision IN ('accepted', 'edited', 'rejected')),
  final_text TEXT NOT NULL,
  reject_reason TEXT,
  reviewed_by INTEGER,
  reviewed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (ai_support_id, block),
  FOREIGN KEY (ai_support_id) REFERENCES ai_support(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE visit_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visit_id INTEGER NOT NULL,
  version_no INTEGER NOT NULL,
  exam_notes TEXT,
  result_text TEXT,
  prescription TEXT,
  follow_up_at TEXT,
  result_status TEXT NOT NULL,
  saved_by INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP, prescription_items_json TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id) ON DELETE CASCADE,
  FOREIGN KEY (saved_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE prescription_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visit_id INTEGER NOT NULL,
  drug_name TEXT NOT NULL,
  dose TEXT,
  slots TEXT NOT NULL,
  duration_days INTEGER,
  instructions TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (visit_id) REFERENCES visits(id) ON DELETE CASCADE
);

CREATE TABLE patient_medications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL,
  visit_id INTEGER,
  prescribed_by INTEGER,
  drug_name TEXT NOT NULL,
  dose TEXT,
  slots TEXT NOT NULL,
  instructions TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'stopped')),
  stopped_at TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (visit_id) REFERENCES visits(id) ON DELETE SET NULL,
  FOREIGN KEY (prescribed_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE medication_doses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  medication_id INTEGER NOT NULL,
  patient_id INTEGER NOT NULL,
  dose_date TEXT NOT NULL,
  slot TEXT NOT NULL CHECK(slot IN ('morning', 'noon', 'afternoon', 'evening')),
  status TEXT NOT NULL CHECK(status IN ('taken', 'skipped')),
  skip_reason TEXT,
  note TEXT,
  recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (medication_id, dose_date, slot),
  FOREIGN KEY (medication_id) REFERENCES patient_medications(id) ON DELETE CASCADE,
  FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE result_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  exam_notes TEXT,
  result_text TEXT,
  prescription TEXT,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_by INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE doctor_schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doctor_id INTEGER NOT NULL,
  day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  max_patients INTEGER NOT NULL DEFAULT 20,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (doctor_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE schedule_overrides (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doctor_id INTEGER NOT NULL,
  override_date TEXT NOT NULL,
  is_available INTEGER NOT NULL DEFAULT 0,
  reason TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (doctor_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE lab_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visit_id INTEGER NOT NULL,
  test_name TEXT NOT NULL,
  test_code TEXT,
  urgency TEXT NOT NULL DEFAULT 'routine' CHECK(urgency IN ('routine', 'urgent', 'stat')),
  status TEXT NOT NULL DEFAULT 'ordered' CHECK(status IN ('ordered', 'in_progress', 'completed', 'cancelled')),
  result_text TEXT,
  notes TEXT,
  ordered_by INTEGER,
  ordered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME,
  FOREIGN KEY (visit_id) REFERENCES visits(id) ON DELETE CASCADE,
  FOREIGN KEY (ordered_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE icd10_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  description_vi TEXT NOT NULL,
  description_en TEXT,
  category TEXT
);

CREATE TABLE drug_interactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  drug_a TEXT NOT NULL,
  drug_b TEXT NOT NULL,
  severity TEXT NOT NULL CHECK(severity IN ('high', 'moderate', 'low')),
  description_vi TEXT NOT NULL,
  recommendation_vi TEXT
);

CREATE TABLE alert_thresholds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL UNIQUE,
  systolic_high INTEGER NOT NULL,
  heart_rate_high INTEGER NOT NULL,
  spo2_low INTEGER NOT NULL,
  weight_gain_kg REAL NOT NULL,
  weight_window_days INTEGER NOT NULL,
  baseline_weight REAL,
  updated_by INTEGER,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_visits_date_queue ON visits(visit_date, queue_number);

CREATE INDEX idx_visits_patient ON visits(patient_id);

CREATE INDEX idx_vitals_user ON vitals(user_id);

CREATE INDEX idx_vitals_visit ON vitals(visit_id);

CREATE INDEX idx_notifications_user ON notifications(user_id);

CREATE INDEX idx_visit_versions_visit ON visit_versions(visit_id, version_no);

CREATE INDEX idx_patient_meds_patient ON patient_medications(patient_id, status);
