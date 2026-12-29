DROP TABLE funding_line;
DROP TABLE funding_source;
DROP TABLE funding;

CREATE TABLE funding (
  run_id         INTEGER NOT NULL REFERENCES run,
  funding_id     TEXT NOT NULL,
  store_id       TEXT NOT NULL,
  source_kind    TEXT NOT NULL CHECK (source_kind IN ('batch', 'till_day', 'dispute', 'unknown')),
  due_date       TEXT,
  state          TEXT NOT NULL CHECK (state IN ('not_due', 'no_file', 'missing', 'received', 'different', 'unexplained')),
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

CREATE INDEX txn_row_by_batch ON txn_row (batch_id);
CREATE INDEX bank_row_by_key ON bank_row (
  account || '|' || posted_date || '|' || description || '|' || cents || '|' || copy_no
);
