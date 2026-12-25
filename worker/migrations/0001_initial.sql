CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL CHECK(json_valid(data)),
  name_lower TEXT GENERATED ALWAYS AS (json_extract(data, '$.nameLower')) STORED UNIQUE
);
CREATE TABLE payment_methods (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL CHECK(json_valid(data)),
  name_lower TEXT GENERATED ALWAYS AS (json_extract(data, '$.nameLower')) STORED UNIQUE
);
CREATE TABLE expenses (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL CHECK(json_valid(data)),
  category_id TEXT GENERATED ALWAYS AS (json_extract(data, '$.categoryId')) STORED NOT NULL REFERENCES categories(id),
  payment_method_id TEXT GENERATED ALWAYS AS (json_extract(data, '$.paymentMethodId')) STORED NOT NULL REFERENCES payment_methods(id),
  date TEXT GENERATED ALWAYS AS (json_extract(data, '$.date')) STORED NOT NULL
);
CREATE INDEX expenses_date ON expenses(date);
CREATE INDEX expenses_category ON expenses(category_id);
CREATE INDEX expenses_payment ON expenses(payment_method_id);
CREATE TABLE settings (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)));
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE backup_status (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  last_success TEXT,
  last_error TEXT,
  digest TEXT,
  file_sha TEXT
);
