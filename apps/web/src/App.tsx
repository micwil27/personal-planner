import { useState } from "react";
import TaskListsPanel from "./TaskListsPanel";
import TaskListPanel from "./TaskListPanel";
import "./App.css";

function App() {
  const [selectedListId, setSelectedListId] = useState<number | null>(null);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [isCreatingList, setIsCreatingList] = useState(false);
  const [deletingListIds, setDeletingListIds] = useState<number[]>([]);

  function handleDeletingListChange(listId: number, isDeleting: boolean) {
    setDeletingListIds((ids) =>
      isDeleting ? [...ids, listId] : ids.filter((id) => id !== listId),
    );
  }

  function handleListDeleted(listId: number) {
    setSelectedListId((currentId) => (currentId === listId ? null : currentId));
  }

  const isSelectedListDeleting =
    selectedListId !== null && deletingListIds.includes(selectedListId);

  return (
    <main>
      <h1>Personal Planner</h1>
      <p>Your planning starts here.</p>

      <TaskListsPanel
        selectedListId={selectedListId}
        isAddingTask={isAddingTask}
        isCreatingList={isCreatingList}
        onSelect={setSelectedListId}
        onCreatingListChange={setIsCreatingList}
        onDeletingListChange={handleDeletingListChange}
        onListDeleted={handleListDeleted}
      >
        <h2>Tasks</h2>

        {selectedListId === null ? (
          <p>Select a task list to view its tasks.</p>
        ) : (
          <TaskListPanel
            key={selectedListId}
            listId={selectedListId}
            isAddingTask={isAddingTask}
            isAddTaskDisabled={isCreatingList || isSelectedListDeleting}
            onAddingTaskChange={setIsAddingTask}
          />
        )}
      </TaskListsPanel>
    </main>
  );
}

export default App;
