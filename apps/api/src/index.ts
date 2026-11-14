import express from "express";
import { pool } from "./db.js";
import { tasksRouter } from "./routes/tasks.js";
import { taskListsRouter } from "./routes/taskLists.js";
import { usersRouter } from "./routes/users.js";

const app = express();
const PORT = 3000;

app.use(express.json());
app.use("/api/tasks", tasksRouter);
app.use("/api/task-lists", taskListsRouter);
app.use("/api/users", usersRouter);

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "Personal Planner API is running",
  });
});

app.get("/api/db-health", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS current_time");

    res.json({
      status: "ok",
      databaseTime: result.rows[0].current_time,
    });
  } catch (error) {
    console.error("Database connection failed:", error);

    res.status(500).json({
      status: "error",
      message: "Database connection failed",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
