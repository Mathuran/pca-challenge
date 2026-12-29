-- Card reconciliation schema for Cloudflare D1 (SQLite).
-- Money is integer cents. Dates are 'YYYY-MM-DD'. UTC times end in 'Z'.

-- 1. SETUP: what the dealer tells us. Every rule has a start date, so old weeks keep old rules.
-- Rules are only added. For one start date, the highest rule_id is the rule in force, so
-- correcting or confirming a rule keeps the earlier version and who entered it.

CREATE TABLE store (
  store_id     TEXT PRIMARY KEY,
  city         TEXT NOT NULL,
  time_zone    TEXT NOT NULL,
  legal_entity TEXT -- empty until the dealer tells us
) STRICT;

CREATE TABLE merchant_account (
  rule_id INTEGER PRIMARY KEY,
  merchant_id TEXT NOT NULL,
  store_id    TEXT NOT NULL REFERENCES store,
  valid_from  TEXT NOT NULL,
  added_at TEXT NOT NULL,
  added_by TEXT NOT NULL
) STRICT;
CREATE INDEX merchant_account_in_force ON merchant_account (merchant_id, valid_from, rule_id);

CREATE TABLE bank_account (
  rule_id INTEGER PRIMARY KEY,
  account    TEXT NOT NULL,
  store_id   TEXT NOT NULL REFERENCES store,
  valid_from TEXT NOT NULL,
  added_at TEXT NOT NULL,
  added_by TEXT NOT NULL
) STRICT;
CREATE INDEX bank_account_in_force ON bank_account (account, valid_from, rule_id);

CREATE TABLE settlement_rule (
  rule_id INTEGER PRIMARY KEY,
  store_id       TEXT NOT NULL REFERENCES store,
  valid_from     TEXT NOT NULL,
  closes_minute  INTEGER NOT NULL CHECK (closes_minute BETWEEN 0 AND 1440),
  posting_days   INTEGER NOT NULL CHECK (posting_days >= 0),
  confirmed_by   TEXT,
  added_at TEXT NOT NULL,
  added_by TEXT NOT NULL
) STRICT;
CREATE INDEX settlement_rule_in_force ON settlement_rule (store_id, valid_from, rule_id);

CREATE TABLE fee_rule (
  rule_id INTEGER PRIMARY KEY,
  merchant_id  TEXT NOT NULL,
  valid_from   TEXT NOT NULL,
  basis_points INTEGER NOT NULL CHECK (basis_points >= 0),
  fixed_cents  INTEGER NOT NULL CHECK (fixed_cents >= 0),
  confirmed_by TEXT,
  added_at TEXT NOT NULL,
  added_by TEXT NOT NULL
) STRICT;
CREATE INDEX fee_rule_in_force ON fee_rule (merchant_id, valid_from, rule_id);

CREATE TABLE surcharge_rule (
  rule_id INTEGER PRIMARY KEY,
  store_id       TEXT NOT NULL REFERENCES store,
  card_kind      TEXT NOT NULL CHECK (card_kind IN ('CREDIT', 'DEBIT')),
  valid_from     TEXT NOT NULL,
  basis_points   INTEGER NOT NULL CHECK (basis_points >= 0),
  ledger_account TEXT,
  confirmed_by   TEXT,
  added_at TEXT NOT NULL,
  added_by TEXT NOT NULL
) STRICT;
CREATE INDEX surcharge_rule_in_force ON surcharge_rule (store_id, card_kind, valid_from, rule_id);

CREATE TABLE bank_holiday (
  day  TEXT PRIMARY KEY,
  name TEXT NOT NULL
) STRICT;

-- 2. FACTS: exactly what the files said. Rows are only ever added.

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

-- The latest row is the file's status. A new file is held until the conflict views below are
-- empty for it. A file loaded by mistake, or replaced, is withdrawn and not deleted.
CREATE TABLE import_file_status (
  status_id INTEGER PRIMARY KEY,
  file_id   INTEGER NOT NULL REFERENCES import_file,
  status    TEXT NOT NULL CHECK (status IN ('active', 'held', 'withdrawn')),
  replaced_by INTEGER REFERENCES import_file,
  reason    TEXT NOT NULL,
  at        TEXT NOT NULL,
  by        TEXT NOT NULL,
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
  last4        TEXT CHECK (last4 GLOB '[0-9][0-9][0-9][0-9]'),
  cents        INTEGER NOT NULL,
  document     TEXT NOT NULL,
  raw          TEXT NOT NULL,
  PRIMARY KEY (file_id, line_no),
  CHECK ((tender = 'CARD') = (last4 IS NOT NULL))
) STRICT;
CREATE INDEX receipt_row_by_receipt ON receipt_row (store_id, receipt_no);
CREATE INDEX receipt_row_by_card ON receipt_row (last4, cents, posted_utc);

CREATE TABLE txn_row (
  file_id     INTEGER NOT NULL REFERENCES import_file,
  line_no     INTEGER NOT NULL,
  txn_id      TEXT NOT NULL,
  batch_id    TEXT NOT NULL,
  batch_date  TEXT NOT NULL,
  merchant_id TEXT NOT NULL,
  last4       TEXT NOT NULL CHECK (last4 GLOB '[0-9][0-9][0-9][0-9]'),
  txn_utc     TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('SALE', 'REFUND')),
  gross_cents INTEGER NOT NULL,
  fee_cents   INTEGER NOT NULL,
  net_cents   INTEGER NOT NULL,
  reference   TEXT,
  raw         TEXT NOT NULL,
  PRIMARY KEY (file_id, line_no),
  CHECK (gross_cents - fee_cents = net_cents),
  CHECK (reference <> '')
) STRICT;
CREATE INDEX txn_row_by_txn ON txn_row (txn_id);
CREATE INDEX txn_row_by_batch ON txn_row (batch_id);

-- Bank lines have no ID. copy_no counts identical lines within one file, so two real
-- deposits of the same amount stay separate while an overlapping export does not add a third.
CREATE TABLE bank_row (
  file_id     INTEGER NOT NULL REFERENCES import_file,
  line_no     INTEGER NOT NULL,
  posted_date TEXT NOT NULL,
  account     TEXT NOT NULL,
  description TEXT NOT NULL,
  cents       INTEGER NOT NULL,
  copy_no     INTEGER NOT NULL CHECK (copy_no >= 1),
  line_key    TEXT NOT NULL GENERATED ALWAYS AS
    (posted_date || '|' || account || '|' || description || '|' || cents || '|' || copy_no) STORED,
  raw         TEXT NOT NULL,
  PRIMARY KEY (file_id, line_no),
  UNIQUE (file_id, line_key)
) STRICT;
CREATE INDEX bank_row_by_key ON bank_row (line_key);


-- 3. CURRENT VIEW OF THE FACTS: repeats removed, newest version chosen by the file's own
-- dates, so load order does not matter. Files that cover the same dates and disagree are held
-- until a person says which one replaces the other.

CREATE VIEW active_file AS
SELECT f.*
FROM import_file f
WHERE 'active' = (
  SELECT s.status FROM import_file_status s
  WHERE s.file_id = f.file_id ORDER BY s.status_id DESC LIMIT 1
);

CREATE VIEW receipt_history AS
SELECT r.*, f.data_through,
  ROW_NUMBER() OVER (
    PARTITION BY r.store_id, r.receipt_no
    ORDER BY f.data_through DESC, r.file_id DESC, r.line_no DESC
  ) AS age
FROM receipt_row r JOIN active_file f USING (file_id);

CREATE VIEW receipt AS SELECT * FROM receipt_history WHERE age = 1;

CREATE VIEW txn AS
SELECT txn_id, batch_id, batch_date, merchant_id, last4, txn_utc, kind,
       gross_cents, fee_cents, net_cents, MAX(reference) AS reference
FROM txn_row WHERE file_id IN (SELECT file_id FROM active_file)
GROUP BY txn_id, batch_id, batch_date, merchant_id, last4, txn_utc, kind,
         gross_cents, fee_cents, net_cents;

CREATE VIEW bank_line AS
SELECT DISTINCT line_key, posted_date, account, description, cents, copy_no
FROM bank_row WHERE file_id IN (SELECT file_id FROM active_file);

-- Conflicts: a file named in any of these stays held.

CREATE VIEW usable_file AS
SELECT f.*
FROM import_file f
WHERE 'withdrawn' <> (
  SELECT s.status FROM import_file_status s
  WHERE s.file_id = f.file_id ORDER BY s.status_id DESC LIMIT 1
);

-- One receipt number with two different lines in one file, such as a split payment.
CREATE VIEW receipt_line_conflict AS
SELECT file_id, store_id, receipt_no
FROM receipt_row WHERE file_id IN (SELECT file_id FROM usable_file)
GROUP BY file_id, store_id, receipt_no
HAVING COUNT(DISTINCT json_array(posted_local, customer, tender, card_kind, last4, cents, document)) > 1;

-- Two files that end on the same date and disagree about a receipt.
CREATE VIEW receipt_file_conflict AS
SELECT MAX(r.file_id) AS file_id, MIN(r.file_id) AS other_file_id, r.store_id, r.receipt_no
FROM receipt_row r JOIN usable_file f USING (file_id)
GROUP BY r.store_id, r.receipt_no, f.data_through
HAVING COUNT(DISTINCT r.file_id) > 1
  AND COUNT(DISTINCT json_array(posted_local, customer, tender, card_kind, last4, cents, document)) > 1;

-- A transaction may gain a reference later. Nothing else about it may change.
CREATE VIEW txn_conflict AS
SELECT MAX(file_id) AS file_id, MIN(file_id) AS other_file_id, txn_id
FROM txn_row WHERE file_id IN (SELECT file_id FROM usable_file)
GROUP BY txn_id
HAVING COUNT(DISTINCT reference) > 1
  OR COUNT(DISTINCT json_array(batch_id, merchant_id, last4, txn_utc, kind, gross_cents, fee_cents)) > 1;

-- A later bank file covers the same account and day but lacks a line the earlier one had.
CREATE VIEW bank_conflict AS
SELECT DISTINCT later.file_id, a.file_id AS other_file_id, a.line_key
FROM bank_row a
JOIN usable_file earlier ON earlier.file_id = a.file_id
JOIN bank_row later ON later.account = a.account AND later.posted_date = a.posted_date
JOIN usable_file newer ON newer.file_id = later.file_id
WHERE (newer.data_through, newer.file_id) > (earlier.data_through, earlier.file_id)
  AND NOT EXISTS (SELECT 1 FROM bank_row b WHERE b.file_id = later.file_id AND b.line_key = a.line_key);

-- 4. RESULTS: worked out from the facts, one complete set per run. A run that was never
-- published can be deleted; a published one is kept, because people acted on it.

CREATE TABLE run (
  run_id         INTEGER PRIMARY KEY,
  started_at     TEXT NOT NULL,
  finished_at    TEXT,
  engine_version TEXT NOT NULL,
  input_hash     TEXT NOT NULL,
  rules          TEXT NOT NULL CHECK (json_valid(rules))
) STRICT;

CREATE TABLE run_file (
  run_id  INTEGER NOT NULL REFERENCES run ON DELETE CASCADE,
  file_id INTEGER NOT NULL REFERENCES import_file,
  PRIMARY KEY (run_id, file_id)
) STRICT, WITHOUT ROWID;

-- The latest row is the run the screens show. Earlier rows say what was reported and when.
CREATE TABLE publication (
  publication_id INTEGER PRIMARY KEY,
  run_id         INTEGER NOT NULL UNIQUE REFERENCES run,
  at             TEXT NOT NULL
) STRICT;

-- Receipt to processor. A receipt can have several transactions, and one swipe can pay
-- several receipts, so each link carries its share of the money.
CREATE TABLE card_link (
  run_id          INTEGER NOT NULL REFERENCES run ON DELETE CASCADE,
  txn_id          TEXT NOT NULL,
  store_id        TEXT NOT NULL,
  receipt_no      TEXT NOT NULL,
  cents           INTEGER NOT NULL,
  refunds_txn_id  TEXT, -- for a refund, the original charge when it is known
  basis           TEXT NOT NULL CHECK (basis IN ('reference', 'details', 'inferred', 'person')),
  reason          TEXT NOT NULL,
  PRIMARY KEY (run_id, txn_id, store_id, receipt_no),
  CHECK (refunds_txn_id IS NULL OR cents < 0)
) STRICT, WITHOUT ROWID;
CREATE INDEX card_link_by_receipt ON card_link (run_id, store_id, receipt_no);

-- One row for every card receipt, including the ones with no problem, so none can vanish.
CREATE TABLE receipt_result (
  run_id           INTEGER NOT NULL REFERENCES run ON DELETE CASCADE,
  store_id         TEXT NOT NULL,
  receipt_no       TEXT NOT NULL,
  state            TEXT NOT NULL CHECK (state IN ('settled', 'waiting', 'undecided', 'not_found', 'reversed')),
  booked_cents     INTEGER NOT NULL,
  charged_cents    INTEGER NOT NULL CHECK (charged_cents >= 0),
  refunded_cents   INTEGER NOT NULL CHECK (refunded_cents <= 0),
  surcharge_cents  INTEGER NOT NULL,
  difference_cents INTEGER NOT NULL GENERATED ALWAYS AS
    (charged_cents + refunded_cents - booked_cents - surcharge_cents) STORED,
  PRIMARY KEY (run_id, store_id, receipt_no)
) STRICT, WITHOUT ROWID;

-- Processor or till to bank. A funding is the smallest group that can be compared: one
-- deposit may cover two batches, and a short one cannot be pinned on either.
CREATE TABLE funding (
  run_id         INTEGER NOT NULL REFERENCES run ON DELETE CASCADE,
  funding_id     TEXT NOT NULL,
  store_id       TEXT NOT NULL,
  source_kind    TEXT NOT NULL CHECK (source_kind IN ('batch', 'till_day', 'dispute', 'unknown')),
  due_date       TEXT,
  state          TEXT NOT NULL CHECK (state IN ('not_due', 'missing', 'received', 'different', 'unexplained')),
  expected_cents INTEGER NOT NULL,
  received_cents INTEGER NOT NULL,
  sole_match     INTEGER NOT NULL CHECK (sole_match IN (0, 1)), -- no other batch or line fits
  PRIMARY KEY (run_id, funding_id),
  CHECK (state <> 'received' OR expected_cents = received_cents)
) STRICT, WITHOUT ROWID;

CREATE TABLE funding_source (
  run_id         INTEGER NOT NULL,
  source_kind    TEXT NOT NULL CHECK (source_kind IN ('batch', 'till_day', 'dispute')),
  source_id      TEXT NOT NULL,
  funding_id     TEXT NOT NULL,
  expected_cents INTEGER NOT NULL,
  PRIMARY KEY (run_id, source_kind, source_id),
  FOREIGN KEY (run_id, funding_id) REFERENCES funding ON DELETE CASCADE
) STRICT, WITHOUT ROWID;

-- The primary key means a bank line can be used only once.
CREATE TABLE funding_line (
  run_id     INTEGER NOT NULL,
  line_key   TEXT NOT NULL,
  funding_id TEXT NOT NULL,
  cents      INTEGER NOT NULL,
  PRIMARY KEY (run_id, line_key),
  FOREIGN KEY (run_id, funding_id) REFERENCES funding ON DELETE CASCADE
) STRICT, WITHOUT ROWID;

-- Money one store holds for another. Each cause has its own row, never netted.
CREATE TABLE store_balance (
  run_id       INTEGER NOT NULL REFERENCES run ON DELETE CASCADE,
  holder_store TEXT NOT NULL,
  owed_store   TEXT NOT NULL,
  source_kind  TEXT NOT NULL CHECK (source_kind IN ('txn', 'bank_line')),
  source_id    TEXT NOT NULL,
  cents        INTEGER NOT NULL CHECK (cents > 0),
  PRIMARY KEY (run_id, source_kind, source_id),
  CHECK (holder_store <> owed_store)
) STRICT, WITHOUT ROWID;

-- How far each source had been reported when the run was made. "Not due" depends on this.
CREATE TABLE run_coverage (
  run_id       INTEGER NOT NULL REFERENCES run ON DELETE CASCADE,
  source_kind  TEXT NOT NULL CHECK (source_kind IN ('cashiering', 'processor', 'bank')),
  store_id     TEXT NOT NULL REFERENCES store,
  through_date TEXT NOT NULL,
  PRIMARY KEY (run_id, source_kind, store_id)
) STRICT, WITHOUT ROWID;

-- What a person follows across weeks, named after the record it started from. Rows are only
-- added, so notes stay attached when a later run describes the problem differently.
CREATE TABLE problem (
  problem_id  INTEGER PRIMARY KEY,
  anchor_kind TEXT NOT NULL CHECK (anchor_kind IN
    ('receipt', 'txn', 'batch', 'till_day', 'dispute', 'bank_line', 'rule')),
  anchor_id   TEXT NOT NULL,
  store_id    TEXT NOT NULL REFERENCES store,
  UNIQUE (anchor_kind, store_id, anchor_id)
) STRICT;

-- One state for every problem in every run. There is no way to record that a change to the
-- store's books closed a problem, because it collects nothing.
CREATE TABLE problem_state (
  run_id     INTEGER NOT NULL REFERENCES run ON DELETE CASCADE,
  problem_id INTEGER NOT NULL REFERENCES problem,
  state      TEXT NOT NULL CHECK (state IN ('open', 'confirm', 'waiting', 'closed')),
  closed_by  TEXT CHECK (closed_by IN ('money', 'void', 'person')),
  cents      INTEGER NOT NULL, -- at risk; kept when a person closes without proof
  cause_kind TEXT NOT NULL CHECK (cause_kind IN ('file', 'person', 'rule', 'engine')),
  cause_id   TEXT NOT NULL,
  PRIMARY KEY (run_id, problem_id),
  CHECK ((state = 'closed') = (closed_by IS NOT NULL))
) STRICT, WITHOUT ROWID;
CREATE INDEX problem_state_by_problem ON problem_state (problem_id, run_id);

-- finding_key is kind plus subjects. It names what one run says about a problem.
CREATE TABLE finding (
  run_id        INTEGER NOT NULL REFERENCES run ON DELETE CASCADE,
  finding_key   TEXT NOT NULL,
  problem_id    INTEGER NOT NULL REFERENCES problem,
  kind          TEXT NOT NULL,
  level         TEXT NOT NULL CHECK (level IN ('action', 'check', 'waiting', 'closed')),
  store_id      TEXT NOT NULL,
  business_date TEXT NOT NULL,
  cents         INTEGER NOT NULL,
  detail        TEXT NOT NULL,
  evidence_hash TEXT NOT NULL,
  PRIMARY KEY (run_id, finding_key)
) STRICT, WITHOUT ROWID;
CREATE INDEX finding_by_level ON finding (run_id, level, store_id);

CREATE TABLE finding_subject (
  run_id       INTEGER NOT NULL,
  finding_key  TEXT NOT NULL,
  subject_kind TEXT NOT NULL CHECK (subject_kind IN ('receipt', 'txn', 'batch', 'bank_line', 'till_day')),
  subject_id   TEXT NOT NULL,
  PRIMARY KEY (run_id, finding_key, subject_kind, subject_id),
  FOREIGN KEY (run_id, finding_key) REFERENCES finding ON DELETE CASCADE
) STRICT, WITHOUT ROWID;
CREATE INDEX finding_subject_by_subject ON finding_subject (run_id, subject_kind, subject_id);

-- 5. PEOPLE: what the operator decided. Never recalculated, so it survives every new run.

CREATE TABLE decision (
  decision_id   INTEGER PRIMARY KEY,
  problem_id    INTEGER NOT NULL REFERENCES problem,
  evidence_hash TEXT NOT NULL,
  action        TEXT NOT NULL CHECK (action IN ('note', 'assigned', 'explained', 'reopened')),
  assigned_to   TEXT,
  note          TEXT NOT NULL,
  at            TEXT NOT NULL,
  by            TEXT NOT NULL,
  CHECK ((action = 'assigned') = (assigned_to IS NOT NULL))
) STRICT;
CREATE INDEX decision_by_finding ON decision (problem_id, decision_id);

-- Explaining a shortage does not collect it. A correction is the entry or payment that does.
-- The processor or bank record that proves it is added when it arrives.
CREATE TABLE correction (
  correction_id INTEGER PRIMARY KEY,
  problem_id    INTEGER NOT NULL REFERENCES problem,
  kind          TEXT NOT NULL CHECK (kind IN
    ('customer_refund', 'customer_payment', 'store_transfer', 'journal_entry', 'receipt_edit')),
  store_id      TEXT NOT NULL REFERENCES store,
  other_store   TEXT REFERENCES store,
  cents         INTEGER NOT NULL,
  accounting_date TEXT NOT NULL,
  reference     TEXT NOT NULL,
  reverses      INTEGER REFERENCES correction,
  note          TEXT NOT NULL,
  at            TEXT NOT NULL,
  by            TEXT NOT NULL,
  CHECK ((kind = 'store_transfer') = (other_store IS NOT NULL))
) STRICT;
CREATE INDEX correction_by_finding ON correction (problem_id);

-- One bank transfer can prove several corrections, so each proof carries its share.
CREATE TABLE correction_proof (
  correction_id INTEGER NOT NULL REFERENCES correction,
  proof_kind    TEXT NOT NULL CHECK (proof_kind IN ('txn', 'bank_line', 'receipt')),
  proof_id      TEXT NOT NULL,
  cents         INTEGER NOT NULL,
  at            TEXT NOT NULL,
  by            TEXT NOT NULL,
  PRIMARY KEY (correction_id, proof_kind, proof_id)
) STRICT;

-- A person can confirm or rule out a pair. The next run treats this as a fact.
CREATE TABLE link_decision (
  link_decision_id INTEGER PRIMARY KEY,
  txn_id           TEXT NOT NULL,
  store_id         TEXT NOT NULL REFERENCES store,
  receipt_no       TEXT NOT NULL,
  verdict          TEXT NOT NULL CHECK (verdict IN ('same', 'different', 'undecided')),
  note             TEXT NOT NULL,
  at               TEXT NOT NULL,
  by               TEXT NOT NULL
) STRICT;
CREATE INDEX link_decision_by_pair ON link_decision (txn_id, store_id, receipt_no, link_decision_id);

-- The bank file shows only the money. Deadlines and outcomes are entered by a person. A charge
-- can be disputed more than once.
CREATE TABLE dispute_event (
  dispute_event_id INTEGER PRIMARY KEY,
  txn_id           TEXT NOT NULL,
  dispute_no       INTEGER NOT NULL CHECK (dispute_no >= 1),
  event            TEXT NOT NULL CHECK (event IN ('opened', 'evidence_due', 'evidence_sent', 'won', 'lost')),
  event_date       TEXT NOT NULL,
  case_reference   TEXT,
  note             TEXT NOT NULL,
  at               TEXT NOT NULL,
  by               TEXT NOT NULL
) STRICT;
CREATE INDEX dispute_event_by_dispute ON dispute_event (txn_id, dispute_no, dispute_event_id);

-- Closing a period keeps its run for good. The latest row is the period's state.
CREATE TABLE period_event (
  period_event_id INTEGER PRIMARY KEY,
  store_id        TEXT NOT NULL REFERENCES store,
  through_date    TEXT NOT NULL,
  action          TEXT NOT NULL CHECK (action IN ('closed', 'reopened')),
  run_id          INTEGER NOT NULL REFERENCES publication (run_id),
  reason          TEXT NOT NULL,
  at              TEXT NOT NULL,
  by              TEXT NOT NULL
) STRICT;
CREATE INDEX period_event_by_store ON period_event (store_id, through_date, period_event_id);

-- 6. PROTECTION. Each table that is only added to refuses updates and deletes. The insert
-- trigger is needed because INSERT OR REPLACE deletes a row without firing delete triggers.

CREATE TRIGGER merchant_account_no_replace BEFORE INSERT ON merchant_account WHEN EXISTS (SELECT 1 FROM merchant_account WHERE (rule_id = NEW.rule_id)) BEGIN SELECT RAISE(ABORT, 'merchant_account: this row already exists'); END;
CREATE TRIGGER merchant_account_no_update BEFORE UPDATE ON merchant_account BEGIN SELECT RAISE(ABORT, 'merchant_account: rows are only added'); END;
CREATE TRIGGER merchant_account_no_delete BEFORE DELETE ON merchant_account BEGIN SELECT RAISE(ABORT, 'merchant_account: rows are only added'); END;
CREATE TRIGGER bank_account_no_replace BEFORE INSERT ON bank_account WHEN EXISTS (SELECT 1 FROM bank_account WHERE (rule_id = NEW.rule_id)) BEGIN SELECT RAISE(ABORT, 'bank_account: this row already exists'); END;
CREATE TRIGGER bank_account_no_update BEFORE UPDATE ON bank_account BEGIN SELECT RAISE(ABORT, 'bank_account: rows are only added'); END;
CREATE TRIGGER bank_account_no_delete BEFORE DELETE ON bank_account BEGIN SELECT RAISE(ABORT, 'bank_account: rows are only added'); END;
CREATE TRIGGER settlement_rule_no_replace BEFORE INSERT ON settlement_rule WHEN EXISTS (SELECT 1 FROM settlement_rule WHERE (rule_id = NEW.rule_id)) BEGIN SELECT RAISE(ABORT, 'settlement_rule: this row already exists'); END;
CREATE TRIGGER settlement_rule_no_update BEFORE UPDATE ON settlement_rule BEGIN SELECT RAISE(ABORT, 'settlement_rule: rows are only added'); END;
CREATE TRIGGER settlement_rule_no_delete BEFORE DELETE ON settlement_rule BEGIN SELECT RAISE(ABORT, 'settlement_rule: rows are only added'); END;
CREATE TRIGGER fee_rule_no_replace BEFORE INSERT ON fee_rule WHEN EXISTS (SELECT 1 FROM fee_rule WHERE (rule_id = NEW.rule_id)) BEGIN SELECT RAISE(ABORT, 'fee_rule: this row already exists'); END;
CREATE TRIGGER fee_rule_no_update BEFORE UPDATE ON fee_rule BEGIN SELECT RAISE(ABORT, 'fee_rule: rows are only added'); END;
CREATE TRIGGER fee_rule_no_delete BEFORE DELETE ON fee_rule BEGIN SELECT RAISE(ABORT, 'fee_rule: rows are only added'); END;
CREATE TRIGGER surcharge_rule_no_replace BEFORE INSERT ON surcharge_rule WHEN EXISTS (SELECT 1 FROM surcharge_rule WHERE (rule_id = NEW.rule_id)) BEGIN SELECT RAISE(ABORT, 'surcharge_rule: this row already exists'); END;
CREATE TRIGGER surcharge_rule_no_update BEFORE UPDATE ON surcharge_rule BEGIN SELECT RAISE(ABORT, 'surcharge_rule: rows are only added'); END;
CREATE TRIGGER surcharge_rule_no_delete BEFORE DELETE ON surcharge_rule BEGIN SELECT RAISE(ABORT, 'surcharge_rule: rows are only added'); END;
CREATE TRIGGER import_file_no_replace BEFORE INSERT ON import_file WHEN EXISTS (SELECT 1 FROM import_file WHERE (file_id = NEW.file_id) OR (sha256 = NEW.sha256)) BEGIN SELECT RAISE(ABORT, 'import_file: this row already exists'); END;
CREATE TRIGGER import_file_no_update BEFORE UPDATE ON import_file BEGIN SELECT RAISE(ABORT, 'import_file: rows are only added'); END;
CREATE TRIGGER import_file_no_delete BEFORE DELETE ON import_file BEGIN SELECT RAISE(ABORT, 'import_file: rows are only added'); END;
CREATE TRIGGER import_file_status_no_replace BEFORE INSERT ON import_file_status WHEN EXISTS (SELECT 1 FROM import_file_status WHERE (status_id = NEW.status_id)) BEGIN SELECT RAISE(ABORT, 'import_file_status: this row already exists'); END;
CREATE TRIGGER import_file_status_no_update BEFORE UPDATE ON import_file_status BEGIN SELECT RAISE(ABORT, 'import_file_status: rows are only added'); END;
CREATE TRIGGER import_file_status_no_delete BEFORE DELETE ON import_file_status BEGIN SELECT RAISE(ABORT, 'import_file_status: rows are only added'); END;
CREATE TRIGGER receipt_row_no_replace BEFORE INSERT ON receipt_row WHEN EXISTS (SELECT 1 FROM receipt_row WHERE (file_id = NEW.file_id AND line_no = NEW.line_no)) BEGIN SELECT RAISE(ABORT, 'receipt_row: this row already exists'); END;
CREATE TRIGGER receipt_row_no_update BEFORE UPDATE ON receipt_row BEGIN SELECT RAISE(ABORT, 'receipt_row: rows are only added'); END;
CREATE TRIGGER receipt_row_no_delete BEFORE DELETE ON receipt_row BEGIN SELECT RAISE(ABORT, 'receipt_row: rows are only added'); END;
CREATE TRIGGER txn_row_no_replace BEFORE INSERT ON txn_row WHEN EXISTS (SELECT 1 FROM txn_row WHERE (file_id = NEW.file_id AND line_no = NEW.line_no)) BEGIN SELECT RAISE(ABORT, 'txn_row: this row already exists'); END;
CREATE TRIGGER txn_row_no_update BEFORE UPDATE ON txn_row BEGIN SELECT RAISE(ABORT, 'txn_row: rows are only added'); END;
CREATE TRIGGER txn_row_no_delete BEFORE DELETE ON txn_row BEGIN SELECT RAISE(ABORT, 'txn_row: rows are only added'); END;
CREATE TRIGGER bank_row_no_replace BEFORE INSERT ON bank_row WHEN EXISTS (SELECT 1 FROM bank_row WHERE (file_id = NEW.file_id AND line_no = NEW.line_no) OR (file_id = NEW.file_id AND posted_date = NEW.posted_date AND account = NEW.account AND description = NEW.description AND cents = NEW.cents AND copy_no = NEW.copy_no)) BEGIN SELECT RAISE(ABORT, 'bank_row: this row already exists'); END;
CREATE TRIGGER bank_row_no_update BEFORE UPDATE ON bank_row BEGIN SELECT RAISE(ABORT, 'bank_row: rows are only added'); END;
CREATE TRIGGER bank_row_no_delete BEFORE DELETE ON bank_row BEGIN SELECT RAISE(ABORT, 'bank_row: rows are only added'); END;
CREATE TRIGGER publication_no_replace BEFORE INSERT ON publication WHEN EXISTS (SELECT 1 FROM publication WHERE (publication_id = NEW.publication_id) OR (run_id = NEW.run_id)) BEGIN SELECT RAISE(ABORT, 'publication: this row already exists'); END;
CREATE TRIGGER publication_no_update BEFORE UPDATE ON publication BEGIN SELECT RAISE(ABORT, 'publication: rows are only added'); END;
CREATE TRIGGER publication_no_delete BEFORE DELETE ON publication BEGIN SELECT RAISE(ABORT, 'publication: rows are only added'); END;
CREATE TRIGGER problem_no_replace BEFORE INSERT ON problem WHEN EXISTS (SELECT 1 FROM problem WHERE (problem_id = NEW.problem_id) OR (anchor_kind = NEW.anchor_kind AND store_id = NEW.store_id AND anchor_id = NEW.anchor_id)) BEGIN SELECT RAISE(ABORT, 'problem: this row already exists'); END;
CREATE TRIGGER problem_no_update BEFORE UPDATE ON problem BEGIN SELECT RAISE(ABORT, 'problem: rows are only added'); END;
CREATE TRIGGER problem_no_delete BEFORE DELETE ON problem BEGIN SELECT RAISE(ABORT, 'problem: rows are only added'); END;
CREATE TRIGGER decision_no_replace BEFORE INSERT ON decision WHEN EXISTS (SELECT 1 FROM decision WHERE (decision_id = NEW.decision_id)) BEGIN SELECT RAISE(ABORT, 'decision: this row already exists'); END;
CREATE TRIGGER decision_no_update BEFORE UPDATE ON decision BEGIN SELECT RAISE(ABORT, 'decision: rows are only added'); END;
CREATE TRIGGER decision_no_delete BEFORE DELETE ON decision BEGIN SELECT RAISE(ABORT, 'decision: rows are only added'); END;
CREATE TRIGGER link_decision_no_replace BEFORE INSERT ON link_decision WHEN EXISTS (SELECT 1 FROM link_decision WHERE (link_decision_id = NEW.link_decision_id)) BEGIN SELECT RAISE(ABORT, 'link_decision: this row already exists'); END;
CREATE TRIGGER link_decision_no_update BEFORE UPDATE ON link_decision BEGIN SELECT RAISE(ABORT, 'link_decision: rows are only added'); END;
CREATE TRIGGER link_decision_no_delete BEFORE DELETE ON link_decision BEGIN SELECT RAISE(ABORT, 'link_decision: rows are only added'); END;
CREATE TRIGGER correction_no_replace BEFORE INSERT ON correction WHEN EXISTS (SELECT 1 FROM correction WHERE (correction_id = NEW.correction_id)) BEGIN SELECT RAISE(ABORT, 'correction: this row already exists'); END;
CREATE TRIGGER correction_no_update BEFORE UPDATE ON correction BEGIN SELECT RAISE(ABORT, 'correction: rows are only added'); END;
CREATE TRIGGER correction_no_delete BEFORE DELETE ON correction BEGIN SELECT RAISE(ABORT, 'correction: rows are only added'); END;
CREATE TRIGGER correction_proof_no_replace BEFORE INSERT ON correction_proof WHEN EXISTS (SELECT 1 FROM correction_proof WHERE (correction_id = NEW.correction_id AND proof_kind = NEW.proof_kind AND proof_id = NEW.proof_id)) BEGIN SELECT RAISE(ABORT, 'correction_proof: this row already exists'); END;
CREATE TRIGGER correction_proof_no_update BEFORE UPDATE ON correction_proof BEGIN SELECT RAISE(ABORT, 'correction_proof: rows are only added'); END;
CREATE TRIGGER correction_proof_no_delete BEFORE DELETE ON correction_proof BEGIN SELECT RAISE(ABORT, 'correction_proof: rows are only added'); END;
CREATE TRIGGER dispute_event_no_replace BEFORE INSERT ON dispute_event WHEN EXISTS (SELECT 1 FROM dispute_event WHERE (dispute_event_id = NEW.dispute_event_id)) BEGIN SELECT RAISE(ABORT, 'dispute_event: this row already exists'); END;
CREATE TRIGGER dispute_event_no_update BEFORE UPDATE ON dispute_event BEGIN SELECT RAISE(ABORT, 'dispute_event: rows are only added'); END;
CREATE TRIGGER dispute_event_no_delete BEFORE DELETE ON dispute_event BEGIN SELECT RAISE(ABORT, 'dispute_event: rows are only added'); END;
CREATE TRIGGER period_event_no_replace BEFORE INSERT ON period_event WHEN EXISTS (SELECT 1 FROM period_event WHERE (period_event_id = NEW.period_event_id)) BEGIN SELECT RAISE(ABORT, 'period_event: this row already exists'); END;
CREATE TRIGGER period_event_no_update BEFORE UPDATE ON period_event BEGIN SELECT RAISE(ABORT, 'period_event: rows are only added'); END;
CREATE TRIGGER period_event_no_delete BEFORE DELETE ON period_event BEGIN SELECT RAISE(ABORT, 'period_event: rows are only added'); END;

-- Once a run is published, nothing in it can be added, changed or removed.

CREATE TRIGGER run_published_no_insert BEFORE INSERT ON run WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = NEW.run_id) BEGIN SELECT RAISE(ABORT, 'run: this run is published'); END;
CREATE TRIGGER run_published_no_update BEFORE UPDATE ON run WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'run: this run is published'); END;
CREATE TRIGGER run_published_no_delete BEFORE DELETE ON run WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'run: this run is published'); END;
CREATE TRIGGER run_file_published_no_insert BEFORE INSERT ON run_file WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = NEW.run_id) BEGIN SELECT RAISE(ABORT, 'run_file: this run is published'); END;
CREATE TRIGGER run_file_published_no_update BEFORE UPDATE ON run_file WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'run_file: this run is published'); END;
CREATE TRIGGER run_file_published_no_delete BEFORE DELETE ON run_file WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'run_file: this run is published'); END;
CREATE TRIGGER card_link_published_no_insert BEFORE INSERT ON card_link WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = NEW.run_id) BEGIN SELECT RAISE(ABORT, 'card_link: this run is published'); END;
CREATE TRIGGER card_link_published_no_update BEFORE UPDATE ON card_link WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'card_link: this run is published'); END;
CREATE TRIGGER card_link_published_no_delete BEFORE DELETE ON card_link WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'card_link: this run is published'); END;
CREATE TRIGGER receipt_result_published_no_insert BEFORE INSERT ON receipt_result WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = NEW.run_id) BEGIN SELECT RAISE(ABORT, 'receipt_result: this run is published'); END;
CREATE TRIGGER receipt_result_published_no_update BEFORE UPDATE ON receipt_result WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'receipt_result: this run is published'); END;
CREATE TRIGGER receipt_result_published_no_delete BEFORE DELETE ON receipt_result WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'receipt_result: this run is published'); END;
CREATE TRIGGER funding_published_no_insert BEFORE INSERT ON funding WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = NEW.run_id) BEGIN SELECT RAISE(ABORT, 'funding: this run is published'); END;
CREATE TRIGGER funding_published_no_update BEFORE UPDATE ON funding WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'funding: this run is published'); END;
CREATE TRIGGER funding_published_no_delete BEFORE DELETE ON funding WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'funding: this run is published'); END;
CREATE TRIGGER funding_source_published_no_insert BEFORE INSERT ON funding_source WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = NEW.run_id) BEGIN SELECT RAISE(ABORT, 'funding_source: this run is published'); END;
CREATE TRIGGER funding_source_published_no_update BEFORE UPDATE ON funding_source WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'funding_source: this run is published'); END;
CREATE TRIGGER funding_source_published_no_delete BEFORE DELETE ON funding_source WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'funding_source: this run is published'); END;
CREATE TRIGGER funding_line_published_no_insert BEFORE INSERT ON funding_line WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = NEW.run_id) BEGIN SELECT RAISE(ABORT, 'funding_line: this run is published'); END;
CREATE TRIGGER funding_line_published_no_update BEFORE UPDATE ON funding_line WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'funding_line: this run is published'); END;
CREATE TRIGGER funding_line_published_no_delete BEFORE DELETE ON funding_line WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'funding_line: this run is published'); END;
CREATE TRIGGER store_balance_published_no_insert BEFORE INSERT ON store_balance WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = NEW.run_id) BEGIN SELECT RAISE(ABORT, 'store_balance: this run is published'); END;
CREATE TRIGGER store_balance_published_no_update BEFORE UPDATE ON store_balance WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'store_balance: this run is published'); END;
CREATE TRIGGER store_balance_published_no_delete BEFORE DELETE ON store_balance WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'store_balance: this run is published'); END;
CREATE TRIGGER finding_published_no_insert BEFORE INSERT ON finding WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = NEW.run_id) BEGIN SELECT RAISE(ABORT, 'finding: this run is published'); END;
CREATE TRIGGER finding_published_no_update BEFORE UPDATE ON finding WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'finding: this run is published'); END;
CREATE TRIGGER finding_published_no_delete BEFORE DELETE ON finding WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'finding: this run is published'); END;
CREATE TRIGGER finding_subject_published_no_insert BEFORE INSERT ON finding_subject WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = NEW.run_id) BEGIN SELECT RAISE(ABORT, 'finding_subject: this run is published'); END;
CREATE TRIGGER finding_subject_published_no_update BEFORE UPDATE ON finding_subject WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'finding_subject: this run is published'); END;
CREATE TRIGGER finding_subject_published_no_delete BEFORE DELETE ON finding_subject WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'finding_subject: this run is published'); END;
CREATE TRIGGER run_coverage_published_no_insert BEFORE INSERT ON run_coverage WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = NEW.run_id) BEGIN SELECT RAISE(ABORT, 'run_coverage: this run is published'); END;
CREATE TRIGGER run_coverage_published_no_update BEFORE UPDATE ON run_coverage WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'run_coverage: this run is published'); END;
CREATE TRIGGER run_coverage_published_no_delete BEFORE DELETE ON run_coverage WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'run_coverage: this run is published'); END;
CREATE TRIGGER problem_state_published_no_insert BEFORE INSERT ON problem_state WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = NEW.run_id) BEGIN SELECT RAISE(ABORT, 'problem_state: this run is published'); END;
CREATE TRIGGER problem_state_published_no_update BEFORE UPDATE ON problem_state WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'problem_state: this run is published'); END;
CREATE TRIGGER problem_state_published_no_delete BEFORE DELETE ON problem_state WHEN EXISTS (SELECT 1 FROM publication WHERE run_id = OLD.run_id) BEGIN SELECT RAISE(ABORT, 'problem_state: this run is published'); END;
