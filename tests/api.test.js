const request = require("supertest");
const { createApp } = require("../src/app");

// Fresh app (and fresh in-memory store) for every test
let app;
beforeEach(() => {
  app = createApp();
});

describe("health & version", () => {
  test("GET /api/health returns ok", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  test("GET /api/version reports the running container", async () => {
    const res = await request(app).get("/api/version");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ service: "taskboard-backend", hostname: expect.any(String), startedAt: expect.any(String) });
  });
});

describe("tasks CRUD", () => {
  test("lists seeded tasks", async () => {
    const res = await request(app).get("/api/tasks");
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
  });

  test("creates, reads, updates and deletes a task", async () => {
    const created = await request(app).post("/api/tasks").send({ title: "  Write tests  ", priority: "high", category: "devops" });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ title: "Write tests", status: "todo", done: false });

    const id = created.body.id;
    expect((await request(app).get(`/api/tasks/${id}`)).body.title).toBe("Write tests");

    const moved = await request(app).patch(`/api/tasks/${id}`).send({ status: "done" });
    expect(moved.body).toMatchObject({ status: "done", done: true });

    const reopened = await request(app).patch(`/api/tasks/${id}`).send({ done: false });
    expect(reopened.body).toMatchObject({ status: "todo", done: false });

    expect((await request(app).delete(`/api/tasks/${id}`)).status).toBe(200);
    expect((await request(app).get(`/api/tasks/${id}`)).status).toBe(404);
  });

  test("filters by status and search text", async () => {
    const res = await request(app).get("/api/tasks?status=done&q=clone");
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe("Clone the repository");
  });

  test("records activity", async () => {
    await request(app).post("/api/tasks").send({ title: "Logged" });
    const res = await request(app).get("/api/activity");
    expect(res.body[0]).toMatchObject({ action: "created", title: "Logged" });
  });
});

describe("validation", () => {
  test.each([
    [{}, "title is required"],
    [{ title: "x".repeat(121) }, "120 characters"],
    [{ title: "ok", priority: "urgent" }, "priority must be one of"],
    [{ title: "ok", status: "blocked" }, "status must be one of"],
  ])("rejects %j", async (body, message) => {
    const res = await request(app).post("/api/tasks").send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toContain(message);
  });

  test("PATCH cannot overwrite the id", async () => {
    const [first] = (await request(app).get("/api/tasks")).body;
    const res = await request(app).patch(`/api/tasks/${first.id}`).send({ id: "hacked", title: "renamed" });
    expect(res.body.id).toBe(first.id);
  });

  test("malformed JSON returns a JSON 400", async () => {
    const res = await request(app).post("/api/tasks").set("Content-Type", "application/json").send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test("unknown API route returns JSON 404", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
  });
});

describe("stats", () => {
  test("counts by status, priority and category", async () => {
    const res = await request(app).get("/api/stats");
    const { total, done, pending, byStatus } = res.body;
    expect(done + pending).toBe(total);
    expect(byStatus.todo + byStatus.in_progress + byStatus.done).toBe(total);
  });
});
