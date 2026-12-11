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

- Add local sign-in, password confirmation for new accounts, account activation, and server-side ownership for lists and tasks. Verify with two accounts that task views, moves, and recurring updates stay within each account.

- Set an optional due date when creating a task. More options adds notes and daily or weekly repeats in the same save.

- Prepare a Render staging build that serves the frontend and API from one HTTPS address, with server-enforced closed registration and manually provisioned test accounts.

## Learning backlog

- **Walk through the Render staging setup.** Follow the Blueprint from build and startup through the HTTPS address and staging database connection. Trace how the API blocks public registration, how the two test accounts are set up, and how to verify access. Reference commit `cd5dc09ffc5a4aebb9132cd7ad0d74d67ea0b820`.

- **Revisit sign-in and per-user access.** Trace account creation and password hashing, then follow sign-in, the session cookie, and logout. Use two test accounts to see how the API checks list and task ownership, including when moving a task. Reference commit: `feat: add local sign-in and per-user access`.
- **Revisit recurring tasks.** Trace one repeat rule from its database row to the task list and Up Next. Follow a future completion, a single-date skip, and ending a series to see what gets stored and how completed history is preserved.
- **Testing fundamentals and Playwright.** Compare unit, integration, and browser tests. Walk through setup, action, and assertion in an existing planner test, then practice controlling an API response and diagnosing a failed assertion.


## Next: MVP readiness for a private beta

1. **Verify accounts and data access on private staging.** Deploy with a fresh database and sample data. Use two test accounts to verify sign-in, sign-out, and list and task ownership. Define and test a manual account-recovery process for invited testers.
2. **Verify the hosted setup.** Check HTTPS, database migrations during deployment, and expected session behavior after a restart. Restore a database backup to verify that planner data can be recovered.
3. **Test the complete planner workflow on desktop and mobile.** Create a list, add a repeating task, find it in Up Next and Calendar, complete one occurrence, then sign out and back in. Confirm the data and completion state persist.

## Before public sign-up

- Add email verification and self-service password reset before opening registration to the public.

## Later

- Revisit events and habits after the private beta.
