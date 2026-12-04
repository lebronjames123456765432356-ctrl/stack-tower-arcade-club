CREATE OR REPLACE VIEW public.overall_leaderboard WITH (security_invoker = on) AS
SELECT s.user_id, p.display_name, p.avatar_url,
  sum(GREATEST(1::bigint, 101 - s.rnk))::integer AS points,
  count(*)::integer AS games_played,
  p.username
FROM (SELECT scores.user_id, scores.game_slug,
  rank() OVER (PARTITION BY scores.game_slug ORDER BY (CASE WHEN scores.game_slug = 'pullback-golf' THEN scores.score ELSE -scores.score END)) AS rnk
  FROM scores) s
JOIN profiles p ON p.id = s.user_id
GROUP BY s.user_id, p.display_name, p.avatar_url, p.username;