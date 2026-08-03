import express from "express";
import { clearAuthCookie, getCurrentUser, requireAuth } from "../auth.js";
import { toSafeUser } from "../utils/user.js";
import {
  addUserFunds,
  deleteUserById,
  getUserById,
  updateUser,
} from "../db.js";
import { createUser, getUsers } from "../db.js";
import { UpdateUserRequest } from "../../shared/types.js";

const router = express.Router();

router.get("/", async (req, res) => {
  const currentUser = await getCurrentUser(req);
  console.log("currentUser:", currentUser);
  // brak mozliwosci wejscia przez przegladarke na /users jesli nie jestesmy zalogowani
  if (!currentUser) {
    return res.status(401).json({ error: "Brak autoryzacji" });
  }

  return res.status(200).json(toSafeUser(currentUser));
});

router.get("/admin", async (req, res) => {
  console.log("ADMIN ENDPOINT");
  const currentUser = await requireAuth(req, res);
  if (!currentUser) return;

  if (currentUser.role !== "admin") {
    return res.status(403).json({
      error: "Brak uprawnień",
    });
  }

  const users = await getUsers();

  return res.json(users.map(toSafeUser));
});

router.get("/:id", async (req, res) => {
  const currentUser = await getCurrentUser(req);
  console.log("currentUser:", currentUser);
  // brak mozliwosci wejscia przez przegladarke na /users jesli nie jestesmy zalogowani
  if (!currentUser) {
    return res.status(401).json({ error: "Brak autoryzacji" });
  }

  const targetUserId = Number(req.params.id);

  if (currentUser.role !== "admin" && currentUser.id !== targetUserId) {
    return res.status(403).json({ error: "Brak uprawnien" });
  }

  const user = await getUserById(targetUserId);

  if (!user) {
    return res.status(404).json({ error: "Uzytkownik nie istnieje" });
  }

  return res.status(200).json(toSafeUser(user));
});

// dodawnanie uzytkownika przez admina
router.post("/", async (req, res) => {
  const currentUser = await getCurrentUser(req);
  if (!currentUser) {
    return res.status(401).json({ error: "Brak autoryzacji" });
  }

  if (currentUser.role !== "admin") {
    return res
      .status(403)
      .json({ error: "Tylko admin moze tworzyc uzytkownikow tym endpointem" });
  }

  const body = req.body;
  if (
    !body ||
    !body.username ||
    !body.password ||
    body.balance === undefined ||
    !body.role
  ) {
    return res.status(400).json({
      error:
        "Username, password, balance i role sa wymagane. Balance musi byc wieksze niz 0",
    });
  }

  const users = await getUsers();
  if (users.some((entry) => entry.username === body.username)) {
    return res
      .status(409)
      .json({ error: "Uzytkownik o takim username juz istnieje" });
  }

  const newUser = await createUser({
    username: body.username,
    password: body.password,
    role: body.role ?? "user",
    balance: body.balance ?? 0,
  });

  return res.status(201).json(toSafeUser(newUser));
});

router.put("/:id", async (req, res) => {
  const currentUser = await requireAuth(req, res);
  if (!currentUser) {
    return;
  }

  const targetUserId = Number(req.params.id);

  if (currentUser.role !== "admin" && currentUser.id !== targetUserId) {
    return res.status(403).json({ error: "Brak uprawnien" });
  }

  const body = req.body;
  if (!body || (!body.username && !body.password)) {
    return res.status(400).json({ error: "Niepoprawne dane" });
  }

  const updateData: UpdateUserRequest = {
    username: body.username,
    password: body.password,
  };

  if (currentUser.role === "admin") {
    updateData.role = body.role;
    updateData.balance = body.balance;
  }

  const updatedUser = await updateUser(targetUserId, updateData);

  if (!updatedUser) {
    return res.status(404).json({ error: "Uzytkownik nie istnieje" });
  }

  return res.status(200).json(toSafeUser(updatedUser));
});

router.delete("/:id", async (req, res) => {
  const currentUser = await requireAuth(req, res);
  if (!currentUser) {
    return;
  }

  const targetUserId = Number(req.params.id);

  if (currentUser.role !== "admin" && currentUser.id !== targetUserId) {
    return res.status(403).json({ error: "Brak uprawnien" });
  }

  const deleted = await deleteUserById(targetUserId);

  if (!deleted) {
    return res.status(404).json({ error: "Uzytkownik nie istnieje" });
  }

  if (currentUser.id === targetUserId) {
    clearAuthCookie(res);
  }

  return res.status(200).json({ status: "deleted" });
});

router.post("/:id/fund", async (req, res) => {
  const userId = Number(req.params.id);

  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({
      error: "Niepoprawny ID użytkownika",
    });
  }

  const currentUser = await requireAuth(req, res);
  if (!currentUser) return;

  if (currentUser.role !== "admin") {
    return res.status(403).json({
      error: "Tylko admin może zasilać konta",
    });
  }

  const amount = Number(req.body.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({
      error: "Kwota musi być dodatnią liczbą",
    });
  }

  const user = await addUserFunds(userId, amount);

  if (!user) {
    return res.status(404).json({
      error: "Użytkownik nie istnieje",
    });
  }

  return res.json(toSafeUser(user));
});

export default router;
