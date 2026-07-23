import { promises as fs } from "fs";
import { createServer, type IncomingMessage, type ServerResponse } from "http";
import path from "path";
import { fileURLToPath } from "url";
import { handleApiRequest } from "./routes.js";
import pool, { getUsers } from "./db.js";

const PORT = process.env.PORT ?? 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDir = path.resolve(process.cwd(), "frontend");

// testowanie polaczenia z PostgreSQL
async function testConnection(): Promise<void> {
  try {
    const result = await pool.query("SELECT NOW()");
    console.log("Polaczono z PostgreSQL");
    console.log("Czas bazy:", result.rows[0].now);
  } catch (error) {
    console.error("Blad polaczenia z PostgreSQL:", error);
  }
}
async function testGetUsers(): Promise<void> {
  try {
    console.log("Start testGetUsers");

    const users = await getUsers();

    console.log("Users:", users);
  } catch (error) {
    console.error("Blad pobierania userow:", error);
  }
}

const server = createServer(
  async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const url = new URL(
        req.url ?? "/",
        `http://${req.headers.host ?? "localhost:3000"}`,
      );

      if (req.method === "GET" && url.pathname === "/") {
        await sendStaticFile(res, path.join(frontendDir, "index.html"));
        return;
      }

      if (req.method === "GET" && url.pathname.startsWith("/static/")) {
        const relativeFilePath = url.pathname.replace("/static/", "");
        await sendStaticFile(res, path.join(frontendDir, relativeFilePath));
        return;
      }

      const handled = await handleApiRequest(req, res);
      if (handled) {
        return;
      }

      res.statusCode = 404;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: "Not found" }));
    } catch (error) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error:
            error instanceof Error ? error.message : "Internal server error",
        }),
      );
    }
  },
);

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
testConnection();
testGetUsers();
async function sendStaticFile(
  res: ServerResponse,
  filePath: string,
): Promise<void> {
  try {
    const data = await fs.readFile(filePath);
    res.statusCode = 200;
    res.setHeader("Content-Type", getContentType(filePath));
    res.end(data);
  } catch {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ error: "Static file not found" }));
  }
}

function getContentType(filePath: string): string {
  if (filePath.endsWith(".html")) {
    return "text/html; charset=utf-8";
  }
  if (filePath.endsWith(".css")) {
    return "text/css; charset=utf-8";
  }
  if (filePath.endsWith(".js")) {
    return "application/javascript; charset=utf-8";
  }
  return "application/octet-stream";
}
