import { Router } from "express";
import { createUser, getUserByUsername } from "../db.js";
import { clearAuthCookie, generateToken, setAuthCookie } from "../auth.js";
import { toSafeUser } from "../utils/user.js";
const router = Router();

router.post("/register", async (req, res) => {
  const body = req.body;
  if (!body || !body.username || !body.password) {
    return res.status(400).json({ error: "Username i password sa wymagane" });
  }

  const user = await getUserByUsername(body.username);
  if (user) {
    return res
      .status(409)
      .json({ error: "Uzytkownik o takim username juz istnieje" });
  }

  const newUser = await createUser({
    username: body.username,
    password: body.password,
    role: "user",
    balance: 0,
  });

  return res.status(201).json(toSafeUser(newUser));
});

router.post("/login", async (req, res) => {
  const body = req.body;
  if (!body || !body.username || !body.password) {
    return res.status(400).json({ error: "Username i password sa wymagane" });
  }

  const user = await getUserByUsername(body.username);
  if (!user || user.password !== body.password) {
    return res.status(401).json({ error: "Niepoprawne dane logowania" });
  }

  setAuthCookie(res, generateToken(user.id));
  return res.status(200).json(toSafeUser(user));
});

router.post("/logout", (req, res) => {
  clearAuthCookie(res);
  return res.status(200).json({ status: "logged_out" });
});

export default router;
