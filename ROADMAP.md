# Personal Planner roadmap

## Done

- Create, complete, rename, and delete tasks.
- Create task lists and automatically select new lists.
- Show pending states and allow retries for failed task edits and deletions.
- Rename task lists with Save and Cancel. The extracted `TaskListItem` owns the draft, saving state, and retry error. `App` saves the list and preserves the current selection.

## Next

1. **Delete task lists.** Confirm that deleting a list also deletes its tasks. Practice deciding what to show when the selected list disappears.
2. **Filter tasks by completion.** Add All, Active, and Completed views. Practice deriving the visible tasks from the saved tasks and the selected filter.
3. **Add and clear due dates.** Let users set an optional due date and add an Overdue filter once dates are available. Practice handling optional dates across the form, API, and database.

## Later

4. **Sort tasks by due date.** Put dated tasks in order and choose where undated tasks appear. Practice sorting a derived view while preserving the saved task array.
5. **Edit task notes.** Let users add, change, or clear the existing description field. Practice distinguishing an omitted field from a request to clear it.
6. **Search within the selected list.** Find tasks by title and show a message when nothing matches. Practice combining search with filters and sorting.
7. **Move tasks between lists.** Let users pick a destination list. Practice updating the relationship through the API and refreshing the current view after a successful move.
8. **Add automated regression checks.** Start with failed saves, retries, and list switches while a request is pending. Practice turning browser smoke checks into repeatable tests.

## Before sharing the planner

Add sign-in and per-user access. Replace the fixed user ID with the signed-in user's identity and have the server verify ownership of lists and tasks.
