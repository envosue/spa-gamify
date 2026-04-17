-- ============================================
-- Migration 006: Fix Points Sync
-- Recalculates all point columns from actual verified data
-- Safe to re-run at any time
-- ============================================

-- Recalculate total_points, monthly_points, and all_time_points
-- from actual verified task_completions and daily_task_instances
WITH bonus_points AS (
  SELECT
    tc.completed_by AS profile_id,
    COALESCE(SUM(tc.points_awarded), 0) AS pts
  FROM task_completions tc
  WHERE tc.status = 'verified'
  GROUP BY tc.completed_by
),
bonus_verify_points AS (
  SELECT
    tc.verified_by AS profile_id,
    COUNT(*) * 2 AS pts
  FROM task_completions tc
  WHERE tc.status = 'verified' AND tc.verified_by IS NOT NULL
  GROUP BY tc.verified_by
),
daily_points AS (
  SELECT
    dti.completed_by AS profile_id,
    COALESCE(SUM(dti.points_awarded), 0) AS pts
  FROM daily_task_instances dti
  WHERE dti.status = 'verified'
  GROUP BY dti.completed_by
),
daily_verify_points AS (
  SELECT
    dti.verified_by AS profile_id,
    COUNT(*) * 2 AS pts
  FROM daily_task_instances dti
  WHERE dti.status = 'verified' AND dti.verified_by IS NOT NULL
  GROUP BY dti.verified_by
),
bonus_monthly AS (
  SELECT
    tc.completed_by AS profile_id,
    COALESCE(SUM(tc.points_awarded), 0) AS pts
  FROM task_completions tc
  WHERE tc.status = 'verified'
    AND date_trunc('month', tc.verified_at) = date_trunc('month', now())
  GROUP BY tc.completed_by
),
bonus_verify_monthly AS (
  SELECT
    tc.verified_by AS profile_id,
    COUNT(*) * 2 AS pts
  FROM task_completions tc
  WHERE tc.status = 'verified' AND tc.verified_by IS NOT NULL
    AND date_trunc('month', tc.verified_at) = date_trunc('month', now())
  GROUP BY tc.verified_by
),
daily_monthly AS (
  SELECT
    dti.completed_by AS profile_id,
    COALESCE(SUM(dti.points_awarded), 0) AS pts
  FROM daily_task_instances dti
  WHERE dti.status = 'verified'
    AND date_trunc('month', dti.verified_at) = date_trunc('month', now())
  GROUP BY dti.completed_by
),
daily_verify_monthly AS (
  SELECT
    dti.verified_by AS profile_id,
    COUNT(*) * 2 AS pts
  FROM daily_task_instances dti
  WHERE dti.status = 'verified' AND dti.verified_by IS NOT NULL
    AND date_trunc('month', dti.verified_at) = date_trunc('month', now())
  GROUP BY dti.verified_by
),
all_totals AS (
  SELECT
    p.id,
    COALESCE(bp.pts, 0) + COALESCE(bvp.pts, 0) + COALESCE(dp.pts, 0) + COALESCE(dvp.pts, 0) AS calc_total,
    COALESCE(bm.pts, 0) + COALESCE(bvm.pts, 0) + COALESCE(dm.pts, 0) + COALESCE(dvm.pts, 0) AS calc_monthly
  FROM profiles p
  LEFT JOIN bonus_points bp ON bp.profile_id = p.id
  LEFT JOIN bonus_verify_points bvp ON bvp.profile_id = p.id
  LEFT JOIN daily_points dp ON dp.profile_id = p.id
  LEFT JOIN daily_verify_points dvp ON dvp.profile_id = p.id
  LEFT JOIN bonus_monthly bm ON bm.profile_id = p.id
  LEFT JOIN bonus_verify_monthly bvm ON bvm.profile_id = p.id
  LEFT JOIN daily_monthly dm ON dm.profile_id = p.id
  LEFT JOIN daily_verify_monthly dvm ON dvm.profile_id = p.id
)
UPDATE profiles
SET total_points = t.calc_total,
    all_time_points = t.calc_total,
    monthly_points = t.calc_monthly,
    badge_tier = CASE
      WHEN t.calc_total >= 1000 THEN 'platinum'
      WHEN t.calc_total >= 500 THEN 'gold'
      WHEN t.calc_total >= 200 THEN 'silver'
      WHEN t.calc_total >= 50 THEN 'bronze'
      ELSE 'none'
    END
FROM all_totals t
WHERE profiles.id = t.id;
