import { useState } from "react";
import TaskListsPanel from "./components/task-lists/TaskListsPanel";
import TasksPanel from "./components/tasks/TasksPanel";
import "./App.css";

function App() {
  const [selectedListId, setSelectedListId] = useState<number | null>(null);
  const [pendingTaskMoves, setPendingTaskMoves] = useState(0);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [isCreatingList, setIsCreatingList] = useState(false);
  const [deletingListIds, setDeletingListIds] = useState<number[]>([]);

  function handleMovingTaskChange(isMoving: boolean) {
    setPendingTaskMoves((count) => count + (isMoving ? 1 : -1));
  }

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
    <main className="planner">
      <header className="planner-header">
        <h1>Personal Planner</h1>
      </header>

      <TaskListsPanel
        selectedListId={selectedListId}
        isAddingTask={isAddingTask}
        isMovingTask={pendingTaskMoves > 0}
        isCreatingList={isCreatingList}
        onSelect={setSelectedListId}
        onCreatingListChange={setIsCreatingList}
        onDeletingListChange={handleDeletingListChange}
        onListDeleted={handleListDeleted}
      >
        {(taskLists) => selectedListId === null ? (
          <p className="panel-message">Select a task list to view its tasks.</p>
        ) : (
          <TasksPanel
            key={selectedListId}
            listId={selectedListId}
            taskLists={taskLists}
            onMovingTaskChange={handleMovingTaskChange}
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
