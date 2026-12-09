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
- Group task controls in `components/tasks` and list management in `components/task-lists`.

## Next

1. **Filter tasks by completion.** Add All, Active, and Completed views. Practice deriving the visible tasks from the saved tasks and the selected filter.
2. **Improve the planner UI.** Make the selected list clear, place the list picker beside the task panel on wide screens, and stack them on narrow screens. Make task rows easy to scan, with clear Edit and Delete controls, and group the add button and filters with the tasks. Check keyboard navigation and loading, empty, and error states before adding due dates.
3. **Add and clear due dates.** Let users set an optional due date and add an Overdue filter once dates are available. Practice handling optional dates across the form, API, and database.

## Later

4. **Sort tasks by due date.** Put dated tasks in order and choose where undated tasks appear. Practice sorting a derived view while preserving the saved task array.
5. **Edit task notes.** Let users add, change, or clear the existing description field. Practice distinguishing an omitted field from a request to clear it.
6. **Search within the selected list.** Find tasks by title and show a message when nothing matches. Practice combining search with filters and sorting.
7. **Move tasks between lists.** Let users pick a destination list. Practice updating the relationship through the API and refreshing the current view after a successful move.
8. **Add automated regression checks.** Start with failed saves, retries, and list switches while a request is pending. Practice turning browser smoke checks into repeatable tests.

## Before sharing the planner

Add sign-in and per-user access. Replace the fixed user ID with the signed-in user's identity and have the server verify ownership of lists and tasks.
