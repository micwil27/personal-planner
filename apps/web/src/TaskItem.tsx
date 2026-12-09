import { useState } from "react";

interface TaskItemProps {
  title: string;
  completed: boolean;
  onToggle: () => Promise<void>;
}

export default function TaskItem({
  title,
  completed,
  onToggle,
}: TaskItemProps) {
  const [isUpdating, setIsUpdating] = useState(false);

  async function handleChange() {
    setIsUpdating(true);
    try {
      await onToggle();
    } finally {
      setIsUpdating(false);
    }
  }

  return (
    <li>
      <label>
        <input
          type="checkbox"
          checked={completed}
          disabled={isUpdating}
          onChange={handleChange}
        />
        <span style={{ textDecoration: completed ? "line-through" : "none" }}>
          {title}
        </span>
      </label>
    </li>
  );
}
