-- ============================================
-- Migration 008: Add estimated_minutes to tasks for speed flagging
-- Allows admins to set expected completion time per task.
-- The enhanced activity dashboard uses this to flag suspiciously fast completions.
-- ============================================

ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS estimated_minutes integer;

-- Add a comment for clarity
COMMENT ON COLUMN public.tasks.estimated_minutes IS 'Expected minutes to complete this task. Used for speed-flag detection in admin dashboard.';
