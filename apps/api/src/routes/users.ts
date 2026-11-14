import { Router } from "express";
import type { DatabaseError } from "pg";
import {
  getUserById,
  getUserByEmail,
  createUser,
  updateUser,
  deleteUser,
} from "../services/userService.js";
export const usersRouter = Router();

usersRouter.get("/:id", async (req, res) => {
  const userId = Number(req.params.id);

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    res.status(400).json({
      message: "A valid userId is required",
    });
    return;
  }

  try {
    const user = await getUserById(userId);

    if (!user) {
      res.status(404).json({
        message: "User not found",
      });
      return;
    }

    res.json(user);
  } catch (error) {
    console.error("Failed to fetch user:", error);

    res.status(500).json({
      message: "Failed to fetch user",
    });
  }
});

usersRouter.get("/email/:email", async (req, res) => {
  const email = req.params.email;

  if (typeof email !== "string" || email.trim() === "") {
    res.status(400).json({
      message: "A valid email is required",
    });
    return;
  }

  try {
    const user = await getUserByEmail(email.trim());

    if (!user) {
      res.status(404).json({
        message: "User not found",
      });
      return;
    }

    res.json(user);
  } catch (error) {
    console.error("Failed to fetch user:", error);

    res.status(500).json({
      message: "Failed to fetch user",
    });
  }
});

usersRouter.post("/", async (req, res) => {
  const { displayName, email } = req.body ?? {};

  if (
    typeof displayName !== "string" ||
    displayName.trim() === "" ||
    displayName.trim().length > 100
  ) {
    res.status(400).json({
      message: "A valid name is required",
    });
    return;
  }

  if (
    typeof email !== "string" ||
    email.trim() === "" ||
    email.trim().length > 255
  ) {
    res.status(400).json({
      message: "A valid email is required",
    });
    return;
  }

  try {
    const user = await createUser(email.trim(), displayName.trim());
    res.status(201).json(user);
  } catch (error) {
    const dbError = error as DatabaseError;

    if (dbError.code === "23505") {
      res.status(409).json({
        message: "A user with this email already exists",
      });
      return;
    }

    console.error("Failed to create user:", error);

    res.status(500).json({
      message: "Failed to create user",
    });
  }
});

usersRouter.patch("/:id", async (req, res) => {
  const userId = Number(req.params.id);
  const { displayName, email } = req.body ?? {};

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    res.status(400).json({
      message: "A valid userId is required",
    });
    return;
  }

  if (
    typeof displayName !== "string" ||
    displayName.trim() === "" ||
    displayName.trim().length > 100
  ) {
    res.status(400).json({
      message: "A valid name is required",
    });
    return;
  }

  if (
    typeof email !== "string" ||
    email.trim() === "" ||
    email.trim().length > 255
  ) {
    res.status(400).json({
      message: "A valid email is required",
    });
    return;
  }

  try {
    const user = await updateUser(userId, email.trim(), displayName.trim());

    if (!user) {
      res.status(404).json({
        message: "User not found",
      });
      return;
    }

    res.json(user);
  } catch (error) {
    const dbError = error as DatabaseError;

    if (dbError.code === "23505") {
      res.status(409).json({
        message: "A user with this email already exists",
      });
      return;
    }

    console.error("Failed to update user:", error);

    res.status(500).json({
      message: "Failed to update user",
    });
  }
});

usersRouter.delete("/:id", async (req, res) => {
  const userId = Number(req.params.id);

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    res.status(400).json({
      message: "A valid userId is required",
    });
    return;
  }

  try {
    const deleted = await deleteUser(userId);

    if (!deleted) {
      res.status(404).json({
        message: "User not found",
      });
      return;
    }

    res.status(204).send();
  } catch (error) {
    console.error("Failed to delete user:", error);

    res.status(500).json({
      message: "Failed to delete user",
    });
  }
});
