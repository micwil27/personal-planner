# Personal Planner roadmap

## Done

- Create, complete, rename, and delete tasks.
- Create task lists and automatically select new lists.
- Show pending states and allow retries for failed task edits and deletions.
- Rename task lists with Save and Cancel. The extracted `TaskListItem` owns the draft, saving state, and retry error. `App` saves the list and preserves the current selection.
- Delete task lists after confirming that their tasks will also be deleted. Failed deletions leave the list available for retry. Deleting the selected list returns to the list picker.
- Extract the selected list's task view into `TasksPanel`. The panel loads and manages that list's tasks, while `App` keeps the list selection.
- Open the add-task form above the task rows on demand. Cancel discards the draft, a successful save closes the form, and a failed save keeps the draft available for retry.
- Extract the list picker and create-list form into `TaskListsPanel`. The panel owns list data, API requests, and form state. `App` owns selection and coordinates actions shared by the list picker and task panel.
- Group task controls in `components/tasks` and list management in `components/task-lists`. Each feature keeps its own styles and inherits the shared planner palette.
- Filter the selected list's tasks by All, Active, or Completed. The task panel derives the visible rows from saved completion states.
- Give the planner a compact Notebook layout with a paper palette, full-row list selection, responsive panels, shared edit and delete icons on list and task rows, and distinct loading, empty, and error states.

- Add or clear a due date on a task. The Overdue filter shows incomplete tasks due before today.

- Sort tasks by earliest due date, with undated tasks last. The sort works with completion filters and keeps the original list order available.

- Add, edit, and clear task notes using the existing description field. Saved notes appear below the task title.

- Search task titles within the selected list. Search works alongside completion filters and due-date sorting and distinguishes no matches from an empty list.

- Move tasks between lists from the edit form. A successful move keeps the current list selected and preserves the task details.

- Run automated browser regression checks for failed task saves, retry, duplicate submissions, and switching lists during a pending load.

- View incomplete dated tasks across lists in stacked Overdue, Today, and Upcoming groups. Up Next has a compact sidebar entry, shows each task's original list, and lets users complete tasks in place.

- Repeat dated tasks daily or weekly using one saved schedule. Show future dates in Up Next, keep completed occurrences, and let users skip just one date or end the series from that date forward.

- Archive and restore task lists with their tasks and schedules intact. Archived lists are hidden from the active picker and Up Next. A single list options button groups Rename, Archive, and Delete.

- View dated tasks from active lists in a month calendar beside Tasks. Browse months and inspect a selected day, including scheduled repeats and completed occurrences.

## Learning backlog

- **Revisit recurring tasks.** Trace one repeat rule from its database row to the task list and Up Next. Follow a future completion, a single-date skip, and ending a series to see what gets stored and how completed history is preserved.
- **Testing fundamentals and Playwright.** Compare unit, integration, and browser tests. Walk through setup, action, and assertion in an existing planner test, then practice controlling an API response and diagnosing a failed assertion.


## Next

1. **Build sign-in and per-user access locally.** Replace the fixed user ID with the signed-in user's identity. Enforce list and task ownership in the API across regular lists, Up Next, Calendar, and task moves. With two test accounts, verify that each can work with its own data and that requests for the other account's data are denied.

## Later

2. **Deploy a private staging copy.** Use a fresh database with sample data. Verify HTTPS, sign-in sessions, database migrations during deployment, and the two-account ownership checks in staging.

## Before sharing the planner

Decide when to open the planner to other people after sign-in, ownership checks, and the private staging verification are complete.
