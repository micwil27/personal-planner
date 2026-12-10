ALTER TABLE tasks
    ADD COLUMN recurrence TEXT,
    ADD COLUMN next_occurrence_id INTEGER,
    ADD CONSTRAINT tasks_valid_recurrence CHECK (recurrence IN ('daily', 'weekly')),
    ADD CONSTRAINT tasks_recurrence_requires_date CHECK (recurrence IS NULL OR due_at IS NOT NULL);
