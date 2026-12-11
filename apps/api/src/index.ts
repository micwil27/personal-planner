import express from "express";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pool } from "./db.js";

import { tasksRouter } from "./routes/tasks.js";
import { taskListsRouter } from "./routes/taskLists.js";
import { authRouter, requireSignIn, requireSameSiteWrite } from "./routes/auth.js";

const app = express();
const PORT = Number(process.env.PORT ?? 3000);

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "Personal Planner API is running",
  });
});



app.use("/api", requireSameSiteWrite, express.json({ limit: "32kb" }));
app.use("/api/auth", authRouter);
app.use("/api/tasks", requireSignIn, tasksRouter);
app.use("/api/task-lists", requireSignIn, taskListsRouter);

app.get("/api/db-health", requireSignIn, async (req, res) => {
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

app.use("/api", (_req, res) => {
  res.status(404).json({ message: "API route not found." });
});

const webDirectory = process.env.PLANNER_WEB_DIR;
if (webDirectory) {
  const webRoot = resolve(webDirectory);
  if (!existsSync(resolve(webRoot, "index.html"))) {
    throw new Error("PLANNER_WEB_DIR must point to a built frontend containing index.html.");
  }
  app.use(express.static(webRoot));
}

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
