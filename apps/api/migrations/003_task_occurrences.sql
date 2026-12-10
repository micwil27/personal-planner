ALTER TABLE tasks
    ADD COLUMN recurrence_ends_on DATE,
    ADD COLUMN occurrences JSONB NOT NULL DEFAULT '{}';

-- A completed task from the earlier repeat flow becomes a closed history entry.
-- Its existing successor, if any, keeps its own schedule.
UPDATE tasks
SET recurrence_ends_on = (due_at AT TIME ZONE 'UTC')::date,
    occurrences = jsonb_build_object(
        to_char(due_at AT TIME ZONE 'UTC', 'YYYY-MM-DD'),
        jsonb_build_object('status', 'completed', 'title', title, 'description', description)
    )
WHERE recurrence IS NOT NULL AND completed;
