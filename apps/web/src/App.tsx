import { useState } from "react";
import AuthGate, { type Account } from "./components/auth/AuthGate";
import CalendarPanel from "./components/calendar/CalendarPanel";
import TaskListsPanel from "./components/task-lists/TaskListsPanel";
import UpNextPanel from "./components/tasks/UpNextPanel";
import TasksPanel from "./components/tasks/TasksPanel";
import "./App.css";

function Planner({ account, signOut, isSigningOut }: {
  account: Account;
  signOut: () => void;
  isSigningOut: boolean;
}) {
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [selectedView, setSelectedView] = useState<number | "up-next" | null>(null);
  const isUpNextSelected = selectedView === "up-next";
  const selectedListId = typeof selectedView === "number" ? selectedView : null;
  const [pendingTaskUpdates, setPendingTaskUpdates] = useState(0);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [isCreatingList, setIsCreatingList] = useState(false);
  const [deletingListIds, setDeletingListIds] = useState<number[]>([]);

  function handleTaskUpdateChange(isUpdating: boolean) {
    setPendingTaskUpdates((count) => count + (isUpdating ? 1 : -1));
  }

  function handleDeletingListChange(listId: number, isDeleting: boolean) {
    setDeletingListIds((ids) =>
      isDeleting ? [...ids, listId] : ids.filter((id) => id !== listId),
    );
  }

  function handleListDeleted(listId: number) {
    setSelectedView((current) => current === listId ? null : current);
  }

  function handleListArchived(listId: number) {
    setSelectedView((current) => current === listId ? "up-next" : current);
  }

  const isSelectedListDeleting =
    selectedListId !== null && deletingListIds.includes(selectedListId);

  return (
    <main className="planner">
      <header className="planner-header">
        <h1>Personal Planner</h1>
        <nav className="planner-navigation" aria-label="Planner views">
          <button
            type="button"
            aria-pressed={!isCalendarOpen}
            onClick={() => setIsCalendarOpen(false)}
          >
            Tasks
          </button>
          <button
            type="button"
            aria-pressed={isCalendarOpen}
            disabled={isAddingTask || isCreatingList || pendingTaskUpdates > 0 || deletingListIds.length > 0}
            onClick={() => setIsCalendarOpen(true)}
          >
            Calendar
          </button>
        </nav>
        <div className="planner-account">
          <span>{account.displayName}</span>
          <button type="button" disabled={isSigningOut} onClick={signOut}>
            {isSigningOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </header>

      <TaskListsPanel
        isCalendarOpen={isCalendarOpen}
        selectedListId={selectedListId}
        isAddingTask={isAddingTask}
        isTaskUpdatePending={pendingTaskUpdates > 0}
        isUpNextSelected={isUpNextSelected}
        onSelectUpNext={() => setSelectedView("up-next")}
        isCreatingList={isCreatingList}
        onSelect={setSelectedView}
        onListArchived={handleListArchived}
        onCreatingListChange={setIsCreatingList}
        onDeletingListChange={handleDeletingListChange}
        onListDeleted={handleListDeleted}
      >
        {(taskLists) => isCalendarOpen ? (
          <CalendarPanel taskLists={taskLists} />
        ) : isUpNextSelected ? (
          <UpNextPanel taskLists={taskLists} onTaskUpdateChange={handleTaskUpdateChange} />
        ) : selectedListId === null ? (
          <p className="panel-message">Select a task list to view its tasks.</p>
        ) : (
          <TasksPanel
            key={selectedListId}
            listId={selectedListId}
            taskLists={taskLists}
            onMovingTaskChange={handleTaskUpdateChange}
            isAddingTask={isAddingTask}
            isAddTaskDisabled={isCreatingList || isSelectedListDeleting}
            onAddingTaskChange={setIsAddingTask}
          />
        )}
      </TaskListsPanel>
    </main>
  );
}

export default function App() {
  return (
    <AuthGate>
      {(account, signOut, isSigningOut) => (
        <Planner key={account.id} account={account} signOut={signOut} isSigningOut={isSigningOut} />
      )}
    </AuthGate>
  );
}
