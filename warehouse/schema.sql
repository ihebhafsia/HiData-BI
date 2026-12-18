CREATE SCHEMA IF NOT EXISTS bi;
CREATE TABLE IF NOT EXISTS bi.dim_split (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS bi.dim_pool (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS bi.dim_license (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS bi.dim_quality (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS bi.fact_task (
 revision text NOT NULL, task_id text NOT NULL,
 split_id bigint NOT NULL REFERENCES bi.dim_split,
 pool_id bigint NOT NULL REFERENCES bi.dim_pool,
 license_id bigint NOT NULL REFERENCES bi.dim_license,
 quality_id bigint NOT NULL REFERENCES bi.dim_quality,
 training_admissible boolean, nine_point_qualified boolean, usage text,
 eligibility text GENERATED ALWAYS AS (CASE WHEN training_admissible IS TRUE THEN 'eligible' WHEN training_admissible IS FALSE THEN 'not_eligible' ELSE 'unknown' END) STORED,
 PRIMARY KEY (revision, split_id, task_id)
);
CREATE INDEX IF NOT EXISTS fact_license_idx ON bi.fact_task(license_id);
CREATE INDEX IF NOT EXISTS fact_pool_idx ON bi.fact_task(pool_id);
CREATE INDEX IF NOT EXISTS fact_quality_idx ON bi.fact_task(quality_id);
