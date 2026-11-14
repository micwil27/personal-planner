export interface Task {
  id: number;
  listId: number;
  title: string;
  description: string | null;
  completed: boolean;
  dueAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
