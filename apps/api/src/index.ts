import express from "express";
import { pool } from "./db.js";
import { tasksRouter } from "./routes/tasks.js";
import { taskListsRouter } from "./routes/taskLists.js";
import { authRouter, requireSignIn, requireSameSiteWrite } from "./routes/auth.js";

const app = express();
const PORT = Number(process.env.PORT ?? 3000);

app.use("/api", requireSameSiteWrite, express.json({ limit: "32kb" }));
app.use("/api/auth", authRouter);
app.use("/api/tasks", requireSignIn, tasksRouter);
app.use("/api/task-lists", requireSignIn, taskListsRouter);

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

app.use(((error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (error.status === 400 || error.status === 413) {
    res.status(error.status).json({ message: "Invalid request body." });
    return;
  }
  console.error("Planner API request failed:", error.code ?? error.name);
  res.status(500).json({ message: "Unable to complete the request." });
}) satisfies express.ErrorRequestHandler);

app.listen(PORT, process.env.PLANNER_HOST ?? "127.0.0.1", () => {
  console.log(`Server running on port ${PORT}`);
});
