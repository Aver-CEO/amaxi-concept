-- 1. Журналы только дописываются. Ошибочная операция исправляется обратной операцией, а не правкой записи.
CREATE OR REPLACE FUNCTION amaxi_forbid_journal_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Таблица % только дописывается: % запрещён', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER stock_movements_append_only
  BEFORE UPDATE OR DELETE ON stock_movements
  FOR EACH ROW EXECUTE FUNCTION amaxi_forbid_journal_change();
--> statement-breakpoint
CREATE TRIGGER stock_movements_no_truncate
  BEFORE TRUNCATE ON stock_movements
  FOR EACH STATEMENT EXECUTE FUNCTION amaxi_forbid_journal_change();
--> statement-breakpoint
CREATE TRIGGER audit_log_append_only
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION amaxi_forbid_journal_change();
--> statement-breakpoint
CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION amaxi_forbid_journal_change();
--> statement-breakpoint

-- 2. Справочные данные, нужные и в production (не тестовые).
INSERT INTO storage_locations (id, name, kind, is_sellable, sort) VALUES
  ('store', 'Магазин', 'store', true, 1),
  ('warehouse', 'Склад', 'warehouse', true, 2)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO writeoff_reasons (code, title) VALUES
  ('damage', 'Повреждение'),
  ('defect', 'Брак'),
  ('loss', 'Утеря'),
  ('shortage', 'Недостача по инвентаризации'),
  ('expired', 'Истёк срок годности'),
  ('other', 'Другое')
ON CONFLICT (code) DO NOTHING;
