import { Router } from "express";
import type { DatabaseError } from "pg";

export const taskListsRouter = Router();
import {
  getTaskListsByUserId,
  createTaskList,
  updateTaskList,
  deleteTaskList,
} from "../services/taskListService.js";

taskListsRouter.get("/user/:userId", async (req, res) => {
  const userId = Number(req.params.userId);

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    res.status(400).json({
      message: "A valid userId is required",
    });
    return;
  }

  try {
    const taskLists = await getTaskListsByUserId(userId);
    res.json(taskLists);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch task lists" });
  }
});

taskListsRouter.post("/", async (req, res) => {
  const { userId, name } = req.body ?? {};

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    res.status(400).json({
      message: "A valid userId is required",
    });
    return;
  }

  if (
    typeof name !== "string" ||
    name.trim() === "" ||
    name.trim().length > 100
  ) {
    res.status(400).json({
      message: "A valid name is required",
    });
    return;
  }

  try {
    const taskList = await createTaskList(userId, name.trim());
    res.status(201).json(taskList);
  } catch (error) {
    const dbError = error as DatabaseError;

    if (dbError.code === "23503") {
      res.status(400).json({
        message: "The specified user does not exist",
      });
      return;
    }

    if (dbError.code === "23505") {
      res.status(409).json({
        message: "A task list with this name already exists",
      });
      return;
    }

    console.error("Failed to create task list:", error);

    res.status(500).json({
      message: "Failed to create task list",
    });
  }
});

taskListsRouter.patch("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { name, archived } = req.body ?? {};

  if (!Number.isSafeInteger(id) || id <= 0) {
    res.status(400).json({
      message: "A valid id is required",
    });
    return;
  }

  if (name === undefined && archived === undefined) {
    res.status(400).json({ message: "A name or archive status is required" });
    return;
  }

  if (archived !== undefined && typeof archived !== "boolean") {
    res.status(400).json({ message: "Archive status must be a boolean" });
    return;
  }

  if (
    name !== undefined &&
    (typeof name !== "string" || name.trim() === "" || name.trim().length > 100)
  ) {
    res.status(400).json({
      message: "A valid name is required",
    });
    return;
  }

  try {
    const taskList = await updateTaskList(id, name === undefined ? null : name.trim(), archived);

    if (!taskList) {
      res.status(404).json({
        message: "Task list not found",
      });
      return;
    }

    res.json(taskList);
  } catch (error) {
    const dbError = error as DatabaseError;

    if (dbError.code === "23505") {
      res.status(409).json({
        message: "A task list with this name already exists",
      });
      return;
    }

    console.error("Failed to update task list:", error);

    res.status(500).json({
      message: "Failed to update task list",
    });
  }
});

taskListsRouter.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    res.status(400).json({
      message: "A valid id is required",
    });
    return;
  }

  try {
    const deleted = await deleteTaskList(id);

    if (!deleted) {
      res.status(404).json({
        message: "Task list not found",
      });
      return;
    }

    res.status(204).send();
  } catch (error) {
    console.error("Failed to delete task list:", error);

    res.status(500).json({
      message: "Failed to delete task list",
    });
  }
});
