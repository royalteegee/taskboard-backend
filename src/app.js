const express = require("express");
const cors = require("cors");
const os = require("os");
const { createStore, PRIORITIES, CATEGORIES, STATUSES } = require("./store");

const STARTED_AT = new Date().toISOString();

// Validates a task body. `partial` = PATCH (every field optional).
function validate(body, { partial }) {
  const errors = [];
  const out = {};

  if (body.title !== undefined || !partial) {
    if (typeof body.title !== "string" || body.title.trim() === "") errors.push("title is required");
    else if (body.title.trim().length > 120) errors.push("title must be 120 characters or less");
    else out.title = body.title.trim();
  }
  if (body.description !== undefined) {
    if (typeof body.description !== "string" || body.description.length > 2000) errors.push("description must be a string up to 2000 characters");
    else out.description = body.description;
  }
  const oneOf = (field, allowed) => {
    if (body[field] === undefined) return;
    if (!allowed.includes(body[field])) errors.push(`${field} must be one of: ${allowed.join(", ")}`);
    else out[field] = body[field];
  };
  oneOf("priority", PRIORITIES);
  oneOf("category", CATEGORIES);
  oneOf("status", STATUSES);
  if (body.done !== undefined) {
    if (typeof body.done !== "boolean") errors.push("done must be true or false");
    else out.done = body.done;
  }
  return { errors, value: out };
}

function createApp({ frontendUrl = "http://localhost:5173", store = createStore() } = {}) {
  const app = express();
  app.disable("x-powered-by");
  // In production the frontend's nginx proxies /api, so the browser never makes a
  // cross-origin call. CORS only matters when you run the frontend dev server locally.
  app.use(cors({ origin: frontendUrl }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/tasks", (req, res) => {
    let result = store.list();
    const { category, status, priority, done, q } = req.query;
    if (category) result = result.filter((t) => t.category === category);
    if (status) result = result.filter((t) => t.status === status);
    if (priority) result = result.filter((t) => t.priority === priority);
    if (done !== undefined) result = result.filter((t) => String(t.done) === done);
    if (q) result = result.filter((t) => t.title.toLowerCase().includes(String(q).toLowerCase()));
    res.json(result);
  });

  app.get("/api/tasks/:id", (req, res) => {
    const task = store.get(req.params.id);
    if (!task) return res.status(404).json({ error: "Task not found" });
    res.json(task);
  });

  app.post("/api/tasks", (req, res) => {
    const { errors, value } = validate(req.body || {}, { partial: false });
    if (errors.length) return res.status(400).json({ error: errors.join("; ") });
    res.status(201).json(store.create(value));
  });

  app.patch("/api/tasks/:id", (req, res) => {
    const { errors, value } = validate(req.body || {}, { partial: true });
    if (errors.length) return res.status(400).json({ error: errors.join("; ") });
    const task = store.update(req.params.id, value);
    if (!task) return res.status(404).json({ error: "Task not found" });
    res.json(task);
  });

  app.delete("/api/tasks/:id", (req, res) => {
    const deleted = store.remove(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Task not found" });
    res.json({ message: "Task deleted", task: deleted });
  });

  app.get("/api/stats", (req, res) => {
    const tasks = store.list();
    const count = (fn) => tasks.filter(fn).length;
    const tally = (field, values) => Object.fromEntries(values.map((v) => [v, count((t) => t[field] === v)]));
    res.json({
      total: tasks.length,
      done: count((t) => t.done),
      pending: count((t) => !t.done),
      byStatus: tally("status", STATUSES),
      byPriority: tally("priority", PRIORITIES),
      byCategory: tally("category", CATEGORIES),
    });
  });

  app.get("/api/activity", (req, res) => res.json(store.activity()));

  app.get("/api/meta", (req, res) => res.json({ priorities: PRIORITIES, categories: CATEGORIES, statuses: STATUSES }));

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", uptime: process.uptime().toFixed(2) + "s" });
  });

  // Which container is running? Every deploy starts a new container, so the
  // container ID (hostname) and start time change. That's how you see a deploy happened.
  app.get("/api/version", (req, res) => {
    res.json({
      service: "taskboard-backend",
      startedAt: STARTED_AT,
      node: process.version,
      hostname: os.hostname(), // = container ID inside Docker
    });
  });

  app.use("/api", (req, res) => res.status(404).json({ error: `No route for ${req.method} ${req.originalUrl}` }));

  // Malformed JSON and other errors -> JSON instead of an HTML stack trace
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || 500;
    res.status(status).json({ error: status === 500 ? "Internal server error" : err.message });
  });

  return app;
}

module.exports = { createApp };
