import type { Request, Response } from "express";
import express from "express";
const router = express.Router();

const sseClients = new Set<Response>();

router.get("/", (req, res) => {
  setupSse(req, res);
});

export function setupSse(req: Request, res: Response): void {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.write("\n");
  sseClients.add(res);

  req.on("close", () => {
    sseClients.delete(res);
  });
}

export function broadcastSse(payload: Record<string, unknown>): void {
  const message = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    client.write(message);
  }
}
export default router;
