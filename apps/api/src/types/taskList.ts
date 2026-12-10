export interface TaskList {
  id: number;
  userId: number;
  name: string;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
