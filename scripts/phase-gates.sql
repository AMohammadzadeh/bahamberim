-- All collected history. Filter the event CTE to choose a cohort/time range.
-- Anonymous opens are distinct browser + invite pairs, not pageview counts.
WITH opens AS (
  SELECT visitor_id, list_id, props->>'inviteId' AS invite_id, min(created_at) AS opened_at
  FROM events
  WHERE type = 'invite_opened' AND visitor_id IS NOT NULL AND list_id IS NOT NULL
  GROUP BY visitor_id, list_id, props->>'inviteId'
), converted AS (
  SELECT o.* FROM opens o WHERE EXISTS (
    SELECT 1 FROM events e
    WHERE e.type = 'invite_accepted' AND e.visitor_id = o.visitor_id AND e.list_id = o.list_id
      AND e.props->>'inviteId' = o.invite_id AND e.created_at >= o.opened_at
  )
), joins AS (
  SELECT user_id, list_id, min(created_at) AS joined_at
  FROM events WHERE type = 'invite_accepted' AND user_id IS NOT NULL AND list_id IS NOT NULL
  GROUP BY user_id, list_id
), first_places AS (
  SELECT j.user_id, j.list_id, j.joined_at, min(e.created_at) AS added_at
  FROM joins j LEFT JOIN events e
    ON e.type = 'place_added' AND e.user_id = j.user_id AND e.list_id = j.list_id AND e.created_at >= j.joined_at
  GROUP BY j.user_id, j.list_id, j.joined_at
), durations AS (
  SELECT extract(epoch FROM (added_at - joined_at)) AS seconds FROM first_places
)
SELECT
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
  (SELECT count(*) FROM events WHERE type = 'invite_opened' AND visitor_id IS NULL) AS opens_without_browser_id
FROM durations;
