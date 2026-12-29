DROP TABLE finding_change;

ALTER TABLE run ADD COLUMN compared_run_id INTEGER REFERENCES run;

CREATE TABLE finding_change (
  run_id       INTEGER NOT NULL REFERENCES run,
  change_key   TEXT NOT NULL,
  change       TEXT NOT NULL CHECK (change IN ('opened', 'changed', 'cleared', 'arrived')),
  store_id     TEXT NOT NULL,
  label        TEXT NOT NULL,
  before_kind  TEXT,
  before_level TEXT CHECK (before_level IN ('action', 'check', 'waiting', 'closed')),
  before_cents INTEGER,
  after_key    TEXT,
  PRIMARY KEY (run_id, change_key),
  FOREIGN KEY (run_id, after_key) REFERENCES finding (run_id, finding_key),
  CHECK (before_kind IS NOT NULL OR after_key IS NOT NULL)
) STRICT, WITHOUT ROWID;

CREATE TABLE finding_change_file (
  run_id     INTEGER NOT NULL,
  change_key TEXT NOT NULL,
  file_id    INTEGER NOT NULL REFERENCES import_file,
  PRIMARY KEY (run_id, change_key, file_id),
  FOREIGN KEY (run_id, change_key) REFERENCES finding_change
) STRICT, WITHOUT ROWID;
