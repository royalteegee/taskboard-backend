require("dotenv").config();
const { createApp } = require("./src/app");

const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

const app = createApp({ frontendUrl: FRONTEND_URL });

const server = app.listen(PORT, () => {
  console.log(`\n🚀 Backend running on http://localhost:${PORT}`);
  console.log(`   Accepting requests from: ${FRONTEND_URL}`);
  console.log(`   Health check: http://localhost:${PORT}/api/health\n`);
});

// `docker stop` sends SIGTERM — close cleanly instead of being killed after 10s
process.on("SIGTERM", () => server.close(() => process.exit(0)));
