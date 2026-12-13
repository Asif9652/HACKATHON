import { app } from "./app.js";
import { env } from "./config/env.js";

const server = app.listen(env.PORT, () => {
  console.log(`Brief Ready API listening on http://localhost:${env.PORT}`);
});

function shutDown(signal: string) {
  console.log(`${signal} received; closing API server.`);
  server.close(() => process.exit(0));
}

process.on("SIGINT", () => shutDown("SIGINT"));
process.on("SIGTERM", () => shutDown("SIGTERM"));
