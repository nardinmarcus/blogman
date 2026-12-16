-- Migration 012 copies every row of these tables into retired_table_rows by
-- naming each column. Refuse to run if an existing table has other columns
-- than listed here, so no column can be left out of the archive. (Preflights
-- also run before earlier pending migrations create these tables.)
WITH expected_columns(name, columns) AS (
  VALUES
    ('activity_notifications', 'id,notification_id,source_type,source_id,title,detail,status,acknowledged,created_at,updated_at'),
    ('publish_attempts', 'id,attempt_key,schedule_id,attempt_no,started_at,finished_at,outcome,error,created_at,updated_at'),
    ('publish_preparations', 'id,preparation_id,article_id,post_ref,bound_version,bound_revision,source,status,restore_point_id,created_at,applied_at,updated_at'),
    ('publish_schedules', 'id,schedule_id,article_id,version,scheduled_at,timezone,status,attempt_count,last_error,claimed_at,lease_expires_at,lease_token,revision,next_attempt_at,stale_reason,fired_event_id,created_at,updated_at'),
    ('publish_suggestions', 'id,suggestion_id,preparation_id,article_id,field,value,field_before,basis_sha256,bound_version,status,applied_operation_id,created_at,decided_at,updated_at'),
    ('rollout_control_events', 'id,operation_id,control_key,control_kind,previous_enabled,desired_enabled,candidate_id,evidence_sha256,evidence_state,actor,reason,occurred_at'),
    ('rollout_controls', 'control_key,control_kind,desired_enabled,candidate_id,evidence_sha256,evidence_state,actor,reason,updated_at'),
    ('schedule_control_ops', 'id,operation_id,schedule_id,action,result,created_at'),
    ('workbench_controls', 'id,key,enabled,updated_at')
)
SELECT expected_columns.name || ' columns differ from migration 012' AS issue
FROM expected_columns
JOIN sqlite_schema ON sqlite_schema.type = 'table' AND sqlite_schema.name = expected_columns.name
WHERE expected_columns.columns IS NOT (
  SELECT group_concat(name, ',') FROM (
    SELECT name FROM pragma_table_info(expected_columns.name) ORDER BY cid
  )
)
ORDER BY issue;
