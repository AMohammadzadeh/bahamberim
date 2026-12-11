-- Session-local settings and examples in docs/product-events.md.
WITH settings AS (
  SELECT nullif(current_setting('funnel.rollout', true), '')::timestamptz AS rollout,
         coalesce(nullif(current_setting('funnel.qa', true), '')::jsonb, '{}'::jsonb) AS qa
), eligible AS (
  SELECT e.* FROM events e CROSS JOIN settings s
  WHERE NOT coalesce((s.qa->'users') ? e.user_id, false)
    AND NOT coalesce((s.qa->'lists') ? e.list_id, false)
    AND NOT coalesce((s.qa->'visitors') ? e.visitor_id, false)
    AND (acquisition->>'medium') IS DISTINCT FROM 'qa'
    AND NOT coalesce(acquisition @> '{"source":"test","medium":"check","campaign":"readiness"}', false)
), opens AS (
  SELECT visitor_id, list_id, props->>'inviteId' AS invite_id, min(created_at) AS opened_at
  FROM eligible
  WHERE type = 'invite_opened' AND visitor_id IS NOT NULL AND list_id IS NOT NULL
  GROUP BY visitor_id, list_id, props->>'inviteId'
), converted AS (
  SELECT o.* FROM opens o WHERE EXISTS (
    SELECT 1 FROM eligible e
    WHERE e.type = 'invite_accepted' AND e.visitor_id = o.visitor_id AND e.list_id = o.list_id
      AND e.props->>'inviteId' = o.invite_id AND e.created_at >= o.opened_at
  )
), joins AS (
  SELECT user_id, list_id, min(created_at) AS joined_at
  FROM eligible WHERE type = 'invite_accepted' AND user_id IS NOT NULL AND list_id IS NOT NULL
  GROUP BY user_id, list_id
), first_places AS (
  SELECT j.user_id, j.list_id, j.joined_at, min(e.created_at) AS added_at
  FROM joins j LEFT JOIN eligible e
    ON e.type = 'place_added' AND e.user_id = j.user_id AND e.list_id = j.list_id AND e.created_at >= j.joined_at
  GROUP BY j.user_id, j.list_id, j.joined_at
), durations AS (
  SELECT extract(epoch FROM (added_at - joined_at)) AS seconds FROM first_places
), recent AS (
  SELECT e.* FROM eligible e CROSS JOIN settings s
  WHERE e.created_at >= s.rollout AND user_id IS NOT NULL AND list_id IS NOT NULL
), created AS (
  SELECT list_id, user_id, min(created_at) AS started
  FROM recent WHERE type = 'list_created' GROUP BY list_id, user_id
), pages AS (
  SELECT c.list_id, c.user_id, min(e.created_at) AS opened
  FROM created c JOIN recent e USING (list_id, user_id)
  WHERE e.type = 'invite_page_opened' AND e.created_at >= c.started
  GROUP BY c.list_id, c.user_id
), shares AS (
  SELECT DISTINCT p.list_id, p.user_id FROM pages p JOIN recent e USING (list_id, user_id)
  WHERE e.type = 'invite_shared' AND e.props->>'method' IN ('copy','share_sheet') AND e.created_at >= p.opened
), invited AS (
  SELECT list_id, user_id, min(created_at) AS joined
  FROM recent WHERE type = 'invite_accepted' GROUP BY list_id, user_id
), attempts AS (
  SELECT e.* FROM invited i JOIN recent e USING (list_id, user_id)
  WHERE e.created_at >= i.joined AND e.type IN ('add_opened','add_abandoned') AND e.props->>'joiner' = 'true'
), counts AS (
  SELECT (SELECT count(*) FROM created) AS created_lists,
         (SELECT count(*) FROM pages) AS opened_lists,
         (SELECT count(*) FROM shares) AS shared_lists,
         (SELECT count(*) FROM invited) AS invited_pairs,
         count(DISTINCT (user_id,list_id)) FILTER (WHERE type = 'add_opened') AS adding_pairs,
         count(*) FILTER (WHERE type = 'add_opened') AS add_attempts,
         count(*) FILTER (WHERE type = 'add_abandoned') AS observed_exits
  FROM attempts
), breakdown AS (
  SELECT step, count(a.id) AS n
  FROM unnest(ARRAY['search','search_no_results','link','pin','form']) AS steps(step)
  LEFT JOIN attempts a ON a.type = 'add_abandoned' AND a.props->>'last_step' = step
  GROUP BY step
)
SELECT
  (SELECT rollout FROM settings) AS measurement_start,
  (SELECT to_jsonb(c) || jsonb_build_object(
    'creator_open_percent', 100.0 * opened_lists / nullif(created_lists,0),
    'creator_share_percent', 100.0 * shared_lists / nullif(opened_lists,0),
    'joiner_add_open_percent', 100.0 * adding_pairs / nullif(invited_pairs,0),
    'abandonment_by_step', (SELECT jsonb_object_agg(step, jsonb_build_object(
      'count', n, 'percent', 100.0 * n / nullif(c.observed_exits,0))) FROM breakdown)
  ) FROM counts c WHERE (SELECT rollout FROM settings) IS NOT NULL) AS activation,
  (SELECT count(*) FROM opens) AS invite_openers,
  (SELECT count(*) FROM converted) AS joined_openers,
  100.0 * (SELECT count(*) FROM converted) / nullif((SELECT count(*) FROM opens), 0) AS invite_to_join_percent,
  (SELECT count(*) FROM joins) AS joins,
  count(seconds) AS joins_with_place,
  count(*) - count(seconds) AS joins_without_place,
  -- Diagnostic median among completed joins; the activation rate below includes all joins.
  percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds) AS median_join_to_first_place_seconds,
  count(*) FILTER (WHERE seconds < 180) AS joins_with_place_under_3_minutes,
  100.0 * count(*) FILTER (WHERE seconds < 180) / nullif(count(*), 0) AS joins_with_place_under_3_minutes_percent,
  (SELECT count(*) FROM eligible WHERE type = 'invite_opened' AND visitor_id IS NULL) AS opens_without_browser_id
FROM durations;
