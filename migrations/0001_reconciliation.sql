CREATE TABLE store (
  store_id     TEXT PRIMARY KEY,
  city         TEXT NOT NULL,
  time_zone    TEXT NOT NULL,
  legal_entity TEXT
) STRICT;

CREATE TABLE merchant_account (
  rule_id     INTEGER PRIMARY KEY,
  merchant_id TEXT NOT NULL,
  store_id    TEXT NOT NULL REFERENCES store,
  valid_from  TEXT NOT NULL,
  added_at    TEXT NOT NULL,
  added_by    TEXT NOT NULL
) STRICT;

CREATE TABLE bank_account (
  rule_id    INTEGER PRIMARY KEY,
  account    TEXT NOT NULL,
  store_id   TEXT NOT NULL REFERENCES store,
  valid_from TEXT NOT NULL,
  added_at   TEXT NOT NULL,
  added_by   TEXT NOT NULL
) STRICT;

CREATE TABLE settlement_rule (
  rule_id       INTEGER PRIMARY KEY,
  store_id      TEXT NOT NULL REFERENCES store,
  valid_from    TEXT NOT NULL,
  closes_minute INTEGER NOT NULL CHECK (closes_minute BETWEEN 0 AND 1440),
  posting_days  INTEGER NOT NULL CHECK (posting_days >= 0),
  confirmed_by  TEXT,
  added_at      TEXT NOT NULL,
  added_by      TEXT NOT NULL
) STRICT;

CREATE TABLE fee_rule (
  rule_id      INTEGER PRIMARY KEY,
  merchant_id  TEXT NOT NULL,
  valid_from   TEXT NOT NULL,
  basis_points INTEGER NOT NULL CHECK (basis_points >= 0),
  fixed_cents  INTEGER NOT NULL CHECK (fixed_cents >= 0),
  confirmed_by TEXT,
  added_at     TEXT NOT NULL,
  added_by     TEXT NOT NULL
) STRICT;

CREATE TABLE surcharge_rule (
  rule_id        INTEGER PRIMARY KEY,
  store_id       TEXT NOT NULL REFERENCES store,
  card_kind      TEXT NOT NULL CHECK (card_kind IN ('CREDIT', 'DEBIT')),
  valid_from     TEXT NOT NULL,
  basis_points   INTEGER NOT NULL CHECK (basis_points >= 0),
  ledger_account TEXT,
  confirmed_by   TEXT,
  added_at       TEXT NOT NULL,
  added_by       TEXT NOT NULL
) STRICT;

CREATE TABLE import_file (
  file_id        INTEGER PRIMARY KEY,
  sha256         TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  kind           TEXT NOT NULL CHECK (kind IN ('cashiering', 'processor', 'bank')),
  store_id       TEXT REFERENCES store,
  data_from      TEXT NOT NULL,
  data_through   TEXT NOT NULL,
  row_count      INTEGER NOT NULL,
  parser_version TEXT NOT NULL,
  loaded_at      TEXT NOT NULL,
  loaded_by      TEXT NOT NULL,
  CHECK ((kind = 'cashiering') = (store_id IS NOT NULL)),
  CHECK (data_from <= data_through)
) STRICT;

CREATE TABLE import_file_status (
  status_id   INTEGER PRIMARY KEY,
  file_id     INTEGER NOT NULL REFERENCES import_file,
  status      TEXT NOT NULL CHECK (status IN ('active', 'held', 'withdrawn')),
  replaced_by INTEGER REFERENCES import_file,
  reason      TEXT NOT NULL,
  at          TEXT NOT NULL,
  by          TEXT NOT NULL,
  CHECK (replaced_by IS NULL OR status = 'withdrawn')
) STRICT;
CREATE INDEX import_file_status_by_file ON import_file_status (file_id, status_id);

CREATE TABLE receipt_row (
  file_id      INTEGER NOT NULL REFERENCES import_file,
  line_no      INTEGER NOT NULL,
  store_id     TEXT NOT NULL REFERENCES store,
  receipt_no   TEXT NOT NULL,
  posted_local TEXT NOT NULL,
  posted_utc   TEXT NOT NULL,
  customer     TEXT NOT NULL,
  tender       TEXT NOT NULL CHECK (tender IN ('CARD', 'CASH', 'CHECK')),
  card_kind    TEXT CHECK (card_kind IN ('CREDIT', 'DEBIT')),
  last4        TEXT,
  cents        INTEGER NOT NULL,
  document     TEXT NOT NULL,
  raw          TEXT NOT NULL,
  PRIMARY KEY (file_id, line_no),
  CHECK ((tender = 'CARD') = (last4 IS NOT NULL))
) STRICT;
CREATE INDEX receipt_row_by_receipt ON receipt_row (store_id, receipt_no);

CREATE TABLE txn_row (
  file_id     INTEGER NOT NULL REFERENCES import_file,
  line_no     INTEGER NOT NULL,
  txn_id      TEXT NOT NULL,
  batch_id    TEXT NOT NULL,
  batch_date  TEXT NOT NULL,
  merchant_id TEXT NOT NULL,
  last4       TEXT NOT NULL,
  txn_utc     TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('SALE', 'REFUND')),
  gross_cents INTEGER NOT NULL,
  fee_cents   INTEGER NOT NULL,
  net_cents   INTEGER NOT NULL,
  reference   TEXT,
  raw         TEXT NOT NULL,
  PRIMARY KEY (file_id, line_no),
  CHECK (gross_cents - fee_cents = net_cents)
) STRICT;
CREATE INDEX txn_row_by_txn ON txn_row (txn_id);

CREATE TABLE bank_row (
  file_id     INTEGER NOT NULL REFERENCES import_file,
  line_no     INTEGER NOT NULL,
  posted_date TEXT NOT NULL,
  account     TEXT NOT NULL,
  description TEXT NOT NULL,
  cents       INTEGER NOT NULL,
  copy_no     INTEGER NOT NULL CHECK (copy_no >= 1),
  raw         TEXT NOT NULL,
  PRIMARY KEY (file_id, line_no)
) STRICT;

CREATE TABLE run (
  run_id         INTEGER PRIMARY KEY,
  finished_at    TEXT NOT NULL,
  engine_version TEXT NOT NULL,
  rules          TEXT NOT NULL CHECK (json_valid(rules))
) STRICT;

CREATE TABLE run_file (
  run_id  INTEGER NOT NULL REFERENCES run,
  file_id INTEGER NOT NULL REFERENCES import_file,
  PRIMARY KEY (run_id, file_id)
) STRICT, WITHOUT ROWID;

CREATE TABLE publication (
  publication_id INTEGER PRIMARY KEY,
  run_id         INTEGER NOT NULL UNIQUE REFERENCES run,
  at             TEXT NOT NULL
) STRICT;

CREATE TABLE card_link (
  run_id         INTEGER NOT NULL REFERENCES run,
  txn_id         TEXT NOT NULL,
  store_id       TEXT NOT NULL,
  receipt_no     TEXT NOT NULL,
  cents          INTEGER NOT NULL,
  refunds_txn_id TEXT,
  basis          TEXT NOT NULL CHECK (basis IN ('reference', 'details', 'inferred', 'person')),
  reason         TEXT NOT NULL,
  PRIMARY KEY (run_id, txn_id, store_id, receipt_no)
) STRICT, WITHOUT ROWID;
CREATE INDEX card_link_by_receipt ON card_link (run_id, store_id, receipt_no);

CREATE TABLE receipt_result (
  run_id          INTEGER NOT NULL REFERENCES run,
  store_id        TEXT NOT NULL,
  receipt_no      TEXT NOT NULL,
  file_id         INTEGER NOT NULL,
  line_no         INTEGER NOT NULL,
  state           TEXT NOT NULL CHECK (state IN ('settled', 'waiting', 'undecided', 'not_found', 'reversed')),
  booked_cents    INTEGER NOT NULL,
  charged_cents   INTEGER NOT NULL CHECK (charged_cents >= 0),
  refunded_cents  INTEGER NOT NULL CHECK (refunded_cents <= 0),
  surcharge_cents INTEGER NOT NULL,
  PRIMARY KEY (run_id, store_id, receipt_no),
  FOREIGN KEY (file_id, line_no) REFERENCES receipt_row
) STRICT, WITHOUT ROWID;

CREATE TABLE funding (
  run_id         INTEGER NOT NULL REFERENCES run,
  funding_id     TEXT NOT NULL,
  store_id       TEXT NOT NULL,
  source_kind    TEXT NOT NULL CHECK (source_kind IN ('batch', 'till_day', 'dispute', 'unknown')),
  due_date       TEXT,
  state          TEXT NOT NULL CHECK (state IN ('not_due', 'missing', 'received', 'different', 'unexplained')),
  expected_cents INTEGER NOT NULL,
  received_cents INTEGER NOT NULL,
  PRIMARY KEY (run_id, funding_id)
) STRICT, WITHOUT ROWID;

CREATE TABLE funding_source (
  run_id         INTEGER NOT NULL,
  source_kind    TEXT NOT NULL CHECK (source_kind IN ('batch', 'till_day', 'dispute')),
  source_id      TEXT NOT NULL,
  funding_id     TEXT NOT NULL,
  expected_cents INTEGER NOT NULL,
  PRIMARY KEY (run_id, source_kind, source_id),
  FOREIGN KEY (run_id, funding_id) REFERENCES funding
) STRICT, WITHOUT ROWID;

CREATE TABLE funding_line (
  run_id     INTEGER NOT NULL,
  line_key   TEXT NOT NULL,
  funding_id TEXT NOT NULL,
  cents      INTEGER NOT NULL,
  PRIMARY KEY (run_id, line_key),
  FOREIGN KEY (run_id, funding_id) REFERENCES funding
) STRICT, WITHOUT ROWID;

CREATE TABLE store_balance (
  run_id       INTEGER NOT NULL REFERENCES run,
  holder_store TEXT NOT NULL,
  owed_store   TEXT NOT NULL,
  source_kind  TEXT NOT NULL CHECK (source_kind IN ('txn', 'bank_line')),
  source_id    TEXT NOT NULL,
  cents        INTEGER NOT NULL CHECK (cents > 0),
  PRIMARY KEY (run_id, source_kind, source_id)
) STRICT, WITHOUT ROWID;

CREATE TABLE finding (
  run_id        INTEGER NOT NULL REFERENCES run,
  finding_key   TEXT NOT NULL,
  kind          TEXT NOT NULL,
  level         TEXT NOT NULL CHECK (level IN ('action', 'check', 'waiting', 'closed')),
  store_id      TEXT NOT NULL,
  business_date TEXT NOT NULL,
  cents         INTEGER NOT NULL,
  label         TEXT NOT NULL,
  detail        TEXT NOT NULL,
  next_step     TEXT NOT NULL,
  PRIMARY KEY (run_id, finding_key)
) STRICT, WITHOUT ROWID;

CREATE TABLE finding_subject (
  run_id       INTEGER NOT NULL,
  finding_key  TEXT NOT NULL,
  subject_kind TEXT NOT NULL CHECK (subject_kind IN ('receipt', 'txn', 'batch', 'bank_line', 'till_day')),
  store_id     TEXT NOT NULL,
  subject_id   TEXT NOT NULL,
  PRIMARY KEY (run_id, finding_key, subject_kind, store_id, subject_id),
  FOREIGN KEY (run_id, finding_key) REFERENCES finding
) STRICT, WITHOUT ROWID;

CREATE TABLE finding_change (
  run_id      INTEGER NOT NULL REFERENCES run,
  finding_key TEXT NOT NULL,
  change      TEXT NOT NULL CHECK (change IN ('opened', 'changed', 'cleared')),
  became_key  TEXT,
  cause_kind  TEXT NOT NULL CHECK (cause_kind IN ('file', 'person', 'rule', 'engine')),
  cause_id    TEXT NOT NULL,
  PRIMARY KEY (run_id, finding_key)
) STRICT, WITHOUT ROWID;

CREATE TABLE decision (
  decision_id INTEGER PRIMARY KEY,
  finding_key TEXT NOT NULL,
  evidence    TEXT NOT NULL,
  action      TEXT NOT NULL CHECK (action IN ('note', 'assigned', 'explained', 'reopened')),
  assigned_to TEXT,
  note        TEXT NOT NULL,
  at          TEXT NOT NULL,
  by          TEXT NOT NULL
) STRICT;
CREATE INDEX decision_by_finding ON decision (finding_key, decision_id);
