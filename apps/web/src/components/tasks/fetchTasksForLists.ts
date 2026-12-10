export async function fetchTasksForLists<Task>(listIds: string[], signal: AbortSignal) {
  const lists = await Promise.all(listIds.map(async (id) => {
    const response = await fetch(`/api/tasks?listId=${id}`, { signal });
    if (!response.ok) throw new Error("Failed to fetch list tasks");
    return response.json() as Promise<Task[]>;
  }));
  return lists.flat();
}
