# Phase 3 — PostgreSQL warehouse
Grain: one task per source revision and split. Four dimensions describe split, pool, license and quality. The fact preserves nullable training eligibility and usage; unknown is not false. Revision is a snapshot identifier, not an event date. No raw instructions are loaded.

Run PostgreSQL 16, set DATABASE_URL, install requirements-warehouse.txt, run the existing ETL with the pinned revision, then python -m warehouse.load. SQL views expose split, license and quality KPIs. Reload replaces only the selected revision transactionally. CI uses an ephemeral PostgreSQL service, runs integration tests and reconciles real data against ETL totals. No permanent database is deployed. Only aggregate evidence is published.
