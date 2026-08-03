import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import pool, { getUsers } from "./db.js";
import carsRouter from "./routes/cars.js";
import sseRouter from "./routes/sse.js";
import usersRouter from "./routes/users.js";
import authRouter from "./routes/auth.js";

const PORT = process.env.PORT ?? 3000;
const frontendDir = path.resolve(process.cwd(), "frontend");

const app = express();

app.use(express.json());

app.use("/static", express.static(frontendDir));

app.get("/", (req, res) => {
  res.sendFile(path.join(frontendDir, "index.html"));
});

app.use("/cars", carsRouter);
app.use("/sse", sseRouter);
app.use("/users", usersRouter);
app.use("/auth", authRouter);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
