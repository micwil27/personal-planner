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

## Next

1. **Add an Up Next view.** Show incomplete tasks with due dates from all lists in stacked Overdue, Today, and Upcoming sections. Show the original list for each task and let users complete tasks from the overview. Practice combining data from multiple lists into one view.

## Later

2. **Add recurring tasks.** Let users repeat tasks on a schedule. Define when the next occurrence appears and practice testing recurrence at calendar boundaries.
3. **Archive task lists.** Hide inactive lists from the main picker and provide a way to restore them with their tasks. Practice a reversible change to list state.
4. **Add a calendar view.** Show due dates from active lists on a month calendar. Let users navigate between months and select a day to see its tasks. Practice grouping tasks by calendar date and handling month boundaries.

## Learning backlog

- **Testing fundamentals and Playwright.** Compare unit, integration, and browser tests. Walk through setup, action, and assertion in an existing planner test, then practice controlling an API response and diagnosing a failed assertion.


## Before sharing the planner

Add sign-in and per-user access. Replace the fixed user ID with the signed-in user's identity and have the server verify ownership of lists and tasks.
