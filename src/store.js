const { randomUUID } = require("crypto");

const PRIORITIES = ["high", "medium", "low"];
const CATEGORIES = ["setup", "config", "devops", "general"];
const STATUSES = ["todo", "in_progress", "done"];

const SEED = [
  { title: "Clone the repository", priority: "high", category: "setup", status: "done" },
  { title: "Install backend dependencies", priority: "high", category: "setup", status: "done" },
  { title: "Set up .env files", priority: "high", category: "config", status: "in_progress" },
  { title: "Write the Terraform for the EC2 instance", priority: "high", category: "devops", status: "in_progress" },
  { title: "Run the backend server", priority: "medium", category: "devops", status: "todo" },
  { title: "Install frontend dependencies", priority: "medium", category: "setup", status: "todo" },
  { title: "Push images to Amazon ECR", priority: "medium", category: "devops", status: "todo" },
  { title: "Dockerize the whole app", priority: "low", category: "devops", status: "todo" },
];

// In-memory store. Every container restart (i.e. every deploy) starts fresh
// from SEED — on purpose, so students can see a new deploy happened.
function createStore() {
  const tasks = [];
  const activity = [];

  const log = (action, task) => {
    activity.unshift({ id: randomUUID(), action, taskId: task.id, title: task.title, at: new Date().toISOString() });
    activity.length = Math.min(activity.length, 50);
  };

  const create = ({ title, description = "", priority = "medium", category = "general", status = "todo" }) => {
    const now = new Date().toISOString();
    const task = {
      id: randomUUID(),
      title,
      description,
      priority,
      category,
      status,
      done: status === "done",
      createdAt: now,
      updatedAt: now,
    };
    tasks.push(task);
    log("created", task);
    return task;
  };

  SEED.forEach((t) => create(t));
  activity.length = 0; // seed data is not "activity"

  return {
    list: () => [...tasks],
    get: (id) => tasks.find((t) => t.id === id),
    create,
    update(id, changes) {
      const task = tasks.find((t) => t.id === id);
      if (!task) return null;
      // keep `done` and `status` in sync whichever one the client sent
      if (changes.status !== undefined) changes.done = changes.status === "done";
      else if (changes.done !== undefined) changes.status = changes.done ? "done" : "todo";
      Object.assign(task, changes, { updatedAt: new Date().toISOString() });
      log(changes.status ? `moved to ${changes.status}` : "updated", task);
      return task;
    },
    remove(id) {
      const index = tasks.findIndex((t) => t.id === id);
      if (index === -1) return null;
      const [deleted] = tasks.splice(index, 1);
      log("deleted", deleted);
      return deleted;
    },
    activity: () => [...activity],
  };
}

module.exports = { createStore, PRIORITIES, CATEGORIES, STATUSES };
