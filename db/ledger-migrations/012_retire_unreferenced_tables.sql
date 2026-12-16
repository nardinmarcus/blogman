-- migration-number: 012
-- Retire tables no code reads or writes (they were allowlisted in
-- tests/migrations/table-references.test.ts). Their rows are kept as JSON in
-- retired_table_rows before the tables are dropped; the preflight refuses to
-- run if any table's columns differ from the lists below.
CREATE TABLE retired_table_rows (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_name TEXT NOT NULL CHECK(length(table_name) > 0),
  row_json TEXT NOT NULL CHECK(json_valid(row_json)),
  retired_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
) STRICT;

INSERT INTO retired_table_rows (table_name, row_json)
SELECT 'activity_notifications', json_object('id', id, 'notification_id', notification_id, 'source_type', source_type, 'source_id', source_id, 'title', title, 'detail', detail, 'status', status, 'acknowledged', acknowledged, 'created_at', created_at, 'updated_at', updated_at)
FROM activity_notifications;
INSERT INTO retired_table_rows (table_name, row_json)
SELECT 'publish_attempts', json_object('id', id, 'attempt_key', attempt_key, 'schedule_id', schedule_id, 'attempt_no', attempt_no, 'started_at', started_at, 'finished_at', finished_at, 'outcome', outcome, 'error', error, 'created_at', created_at, 'updated_at', updated_at)
FROM publish_attempts;
INSERT INTO retired_table_rows (table_name, row_json)
SELECT 'publish_preparations', json_object('id', id, 'preparation_id', preparation_id, 'article_id', article_id, 'post_ref', post_ref, 'bound_version', bound_version, 'bound_revision', bound_revision, 'source', source, 'status', status, 'restore_point_id', restore_point_id, 'created_at', created_at, 'applied_at', applied_at, 'updated_at', updated_at)
FROM publish_preparations;
INSERT INTO retired_table_rows (table_name, row_json)
SELECT 'publish_schedules', json_object('id', id, 'schedule_id', schedule_id, 'article_id', article_id, 'version', version, 'scheduled_at', scheduled_at, 'timezone', timezone, 'status', status, 'attempt_count', attempt_count, 'last_error', last_error, 'claimed_at', claimed_at, 'lease_expires_at', lease_expires_at, 'lease_token', lease_token, 'revision', revision, 'next_attempt_at', next_attempt_at, 'stale_reason', stale_reason, 'fired_event_id', fired_event_id, 'created_at', created_at, 'updated_at', updated_at)
FROM publish_schedules;
INSERT INTO retired_table_rows (table_name, row_json)
SELECT 'publish_suggestions', json_object('id', id, 'suggestion_id', suggestion_id, 'preparation_id', preparation_id, 'article_id', article_id, 'field', field, 'value', value, 'field_before', field_before, 'basis_sha256', basis_sha256, 'bound_version', bound_version, 'status', status, 'applied_operation_id', applied_operation_id, 'created_at', created_at, 'decided_at', decided_at, 'updated_at', updated_at)
FROM publish_suggestions;
INSERT INTO retired_table_rows (table_name, row_json)
SELECT 'rollout_control_events', json_object('id', id, 'operation_id', operation_id, 'control_key', control_key, 'control_kind', control_kind, 'previous_enabled', previous_enabled, 'desired_enabled', desired_enabled, 'candidate_id', candidate_id, 'evidence_sha256', evidence_sha256, 'evidence_state', evidence_state, 'actor', actor, 'reason', reason, 'occurred_at', occurred_at)
FROM rollout_control_events;
INSERT INTO retired_table_rows (table_name, row_json)
SELECT 'rollout_controls', json_object('control_key', control_key, 'control_kind', control_kind, 'desired_enabled', desired_enabled, 'candidate_id', candidate_id, 'evidence_sha256', evidence_sha256, 'evidence_state', evidence_state, 'actor', actor, 'reason', reason, 'updated_at', updated_at)
FROM rollout_controls;
INSERT INTO retired_table_rows (table_name, row_json)
SELECT 'schedule_control_ops', json_object('id', id, 'operation_id', operation_id, 'schedule_id', schedule_id, 'action', action, 'result', result, 'created_at', created_at)
FROM schedule_control_ops;
INSERT INTO retired_table_rows (table_name, row_json)
SELECT 'workbench_controls', json_object('id', id, 'key', key, 'enabled', enabled, 'updated_at', updated_at)
FROM workbench_controls;

DROP TABLE activity_notifications;
DROP TABLE publish_attempts;
DROP TABLE publish_preparations;
DROP TABLE publish_schedules;
DROP TABLE publish_suggestions;
DROP TABLE rollout_control_events;
DROP TABLE rollout_controls;
DROP TABLE schedule_control_ops;
DROP TABLE workbench_controls;
