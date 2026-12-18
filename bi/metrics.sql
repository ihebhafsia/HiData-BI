CREATE OR REPLACE VIEW bi.v_business_kpi AS
SELECT revision, count(*) AS tasks,
 count(*) FILTER (WHERE training_admissible IS TRUE) AS eligible,
 count(*) FILTER (WHERE training_admissible IS FALSE) AS not_eligible,
 count(*) FILTER (WHERE training_admissible IS NULL) AS unknown,
 count(*) FILTER (WHERE nine_point_qualified IS TRUE) AS qualified,
 count(*) FILTER (WHERE usage IS NOT NULL) AS usage_known,
 round(100.0*count(*) FILTER (WHERE training_admissible IS TRUE)/count(*),2) AS eligible_pct,
 round(100.0*count(*) FILTER (WHERE training_admissible IS TRUE)/NULLIF(count(training_admissible),0),2) AS eligible_among_known_pct,
 round(100.0*(count(task_id)+count(split)+count(pool)+count(source_license)+count(quality_bar)+count(training_admissible)+count(nine_point_qualified)+count(usage))/(8*count(*)),2) AS metadata_completeness_pct
FROM bi.v_tasks GROUP BY revision;
CREATE OR REPLACE VIEW bi.v_split_comparison AS
WITH counts AS (
 SELECT revision,split,count(*) AS tasks,count(*) FILTER (WHERE training_admissible IS TRUE) AS eligible,count(*) FILTER (WHERE training_admissible IS NULL) AS unknown,count(*) FILTER (WHERE nine_point_qualified IS TRUE) AS qualified
 FROM bi.v_tasks GROUP BY revision,split
), rates AS (
 SELECT *,round(100.0*eligible/tasks,2) AS eligible_pct,round(100.0*unknown/tasks,2) AS unknown_pct,round(100.0*tasks/sum(tasks) OVER(PARTITION BY revision),2) AS share_pct FROM counts
)
SELECT *,dense_rank() OVER(PARTITION BY revision ORDER BY eligible::numeric/tasks DESC) AS eligibility_rank FROM rates;
CREATE OR REPLACE VIEW bi.v_metadata_coverage AS
SELECT revision, field, count(*) AS tasks,count(*) FILTER (WHERE present) AS populated,round(100.0*count(*) FILTER (WHERE present)/count(*),2) AS coverage_pct
FROM bi.v_tasks CROSS JOIN LATERAL (VALUES ('task_id',task_id IS NOT NULL),('split',split IS NOT NULL),('pool',pool IS NOT NULL),('source_license',source_license IS NOT NULL),('quality_bar',quality_bar IS NOT NULL),('training_admissible',training_admissible IS NOT NULL),('nine_point_qualified',nine_point_qualified IS NOT NULL),('usage',usage IS NOT NULL)) AS m(field,present)
GROUP BY revision,field;
