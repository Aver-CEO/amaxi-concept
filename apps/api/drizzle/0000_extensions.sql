-- Расширения PostgreSQL, нужные до создания таблиц.
-- pg_trgm: триграммный индекс для поиска по названию товара.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
