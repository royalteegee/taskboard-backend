# DevOps Taskboard: Backend 🛠️

A REST API built with **Node.js + Express** that powers the DevOps Taskboard.
It's deployed to AWS EC2 by GitHub Actions. The server itself is built by Terraform in the **taskboard-infra** repo.

## Project structure

```
taskboard-backend/
├── server.js               # starts the HTTP server
├── src/
│   ├── app.js              # routes + validation (createApp)
│   └── store.js            # in-memory data store + seed tasks
├── tests/api.test.js       # Jest + Supertest
├── Dockerfile              # production image (node:24-alpine, non-root)
└── .github/workflows/deploy.yml
```

> Data is stored **in memory**. Every restart, including every deploy, resets it to the seed tasks.

## Run locally

```bash
npm install
cp .env.example .env
npm run dev        # http://localhost:5000/api/health
npm test           # Jest
```

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check (used by the deploy smoke test) |
| GET | `/api/version` | Container ID, start time and Node.js version of the running container |
| GET | `/api/tasks` | List tasks. Filters: `?status=` `?priority=` `?category=` `?done=` `?q=` |
| GET | `/api/tasks/:id` | One task |
| POST | `/api/tasks` | Create `{ title, description?, priority?, category?, status? }` |
| PATCH | `/api/tasks/:id` | Update any of those fields (`status` and `done` stay in sync) |
| DELETE | `/api/tasks/:id` | Delete |
| GET | `/api/stats` | Counts by status / priority / category |
| GET | `/api/activity` | Last 50 create/update/delete events |

Allowed values: priority `high|medium|low`, category `setup|config|devops|general`, status `todo|in_progress|done`.

```bash
curl -X POST http://localhost:5000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title": "My new task", "priority": "high", "category": "devops"}'
```

## CI/CD (`.github/workflows/deploy.yml`)

| Trigger | What runs |
|---|---|
| Pull request | `npm ci` + `npm test` only |
| Push to `main` | test → build image tagged with the commit SHA → push to **ECR** → SSH deploy → smoke test |
| Run workflow + `image_tag` | **Rollback**: skip the build, redeploy an existing image |

Deploy details:
- The pipeline reads the server IP and registry from SSM (`/taskboard/ec2_host`, `/taskboard/ecr_registry`), which Terraform writes.
- The container joins the `taskboard` docker network with **no published port**. Only the frontend's nginx can reach it.
- Smoke test: `/api/health` must answer `ok`. If it doesn't, the previous container is restored and the job fails.

Required GitHub settings are listed in the taskboard-infra README (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `EC2_SSH_KEY`).

## Related repositories
- 🖥️ Frontend: taskboard-frontend
- 🌍 Infrastructure: taskboard-infra (Terraform)
