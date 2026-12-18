CREATE OR REPLACE VIEW bi.v_tasks AS
SELECT f.revision,f.task_id,s.name AS split,p.name AS pool,l.name AS source_license,q.name AS quality_bar,f.training_admissible,f.nine_point_qualified,f.usage,f.eligibility
FROM bi.fact_task f JOIN bi.dim_split s ON s.id=f.split_id JOIN bi.dim_pool p ON p.id=f.pool_id JOIN bi.dim_license l ON l.id=f.license_id JOIN bi.dim_quality q ON q.id=f.quality_id;
CREATE OR REPLACE VIEW bi.v_split_kpi AS
SELECT revision,split,count(*) AS tasks,count(*) FILTER (WHERE eligibility='eligible') AS eligible,count(*) FILTER (WHERE eligibility='unknown') AS unknown,round(100.0*count(*) FILTER (WHERE eligibility='eligible')/count(*),2) AS eligible_pct
FROM bi.v_tasks GROUP BY revision,split;
CREATE OR REPLACE VIEW bi.v_license_kpi AS
SELECT revision,source_license,eligibility,count(*) AS tasks FROM bi.v_tasks GROUP BY revision,source_license,eligibility;
CREATE OR REPLACE VIEW bi.v_quality_kpi AS
SELECT revision,quality_bar,count(*) AS tasks,count(*) FILTER (WHERE nine_point_qualified IS TRUE) AS qualified FROM bi.v_tasks GROUP BY revision,quality_bar;
