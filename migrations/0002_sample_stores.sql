INSERT INTO store (store_id, city, time_zone) VALUES
  ('A1', 'Dallas, TX', 'America/Chicago'),
  ('B1', 'Houston, TX', 'America/Chicago'),
  ('C1', 'El Paso, TX', 'America/Denver');

INSERT INTO merchant_account (merchant_id, store_id, valid_from, added_at, added_by) VALUES
  ('MID-A1', 'A1', '2026-01-01', '2026-12-29T00:00:00Z', 'stores.csv'),
  ('MID-B1', 'B1', '2026-01-01', '2026-12-29T00:00:00Z', 'stores.csv'),
  ('MID-C1', 'C1', '2026-01-01', '2026-12-29T00:00:00Z', 'stores.csv');

INSERT INTO bank_account (account, store_id, valid_from, added_at, added_by) VALUES
  ('x4401', 'A1', '2026-01-01', '2026-12-29T00:00:00Z', 'stores.csv'),
  ('x4402', 'B1', '2026-01-01', '2026-12-29T00:00:00Z', 'stores.csv'),
  ('x4403', 'C1', '2026-01-01', '2026-12-29T00:00:00Z', 'stores.csv');

INSERT INTO settlement_rule (store_id, valid_from, closes_minute, posting_days, added_at, added_by) VALUES
  ('A1', '2026-01-01', 1200, 1, '2026-12-29T00:00:00Z', 'assumed'),
  ('B1', '2026-01-01', 1200, 1, '2026-12-29T00:00:00Z', 'assumed'),
  ('C1', '2026-01-01', 1200, 1, '2026-12-29T00:00:00Z', 'assumed');

INSERT INTO fee_rule (merchant_id, valid_from, basis_points, fixed_cents, added_at, added_by) VALUES
  ('MID-A1', '2026-01-01', 290, 30, '2026-12-29T00:00:00Z', 'inferred from files'),
  ('MID-B1', '2026-01-01', 290, 30, '2026-12-29T00:00:00Z', 'inferred from files'),
  ('MID-C1', '2026-01-01', 290, 30, '2026-12-29T00:00:00Z', 'inferred from files');

INSERT INTO surcharge_rule (store_id, card_kind, valid_from, basis_points, added_at, added_by) VALUES
  ('C1', 'CREDIT', '2026-11-12', 300, '2026-12-29T00:00:00Z', 'inferred from files');
