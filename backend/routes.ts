import type { IncomingMessage, ServerResponse } from "http";
import {
  clearAuthCookie,
  generateToken,
  getAuthCookieName,
  getUserIdFromToken,
  parseCookies,
  setAuthCookie,
} from "./auth.js";
import {
  getCars,
  getUserByUsername,
  getUsers,
  createUser,
  getUserById,
  deleteUserById,
  addUserFunds,
  updateUser,
  getCarById,
  updateCar,
  createCar,
  deleteCarById,
  buyCar,
} from "./db.js";
import type {
  Car,
  CreateCarRequest,
  CreateUserRequest,
  LoginRequest,
  RegisterRequest,
  SafeUser,
  UpdateCarRequest,
  UpdateUserRequest,
  User,
} from "../shared/types.js";

const sseClients = new Set<ServerResponse>();

export async function handleApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<boolean> {
  const method = req.method ?? "GET";
  const url = new URL(req.url ?? "/", "http://localhost:3000");
  const pathname = url.pathname;
  const userIdMatch = pathname.match(/^\/users\/([^/]+)$/); // Endpoint do pobierania, aktualizacji i usuwania użytkownika. matchuje ścieżkę /users/:id, gdzie :id to identyfikator użytkownika
  const userFundMatch = pathname.match(/^\/users\/([^/]+)\/fund$/); // Endpoint do zasilania konta użytkownika. matchuje ścieżkę /users/:id/fund, gdzie :id to identyfikator użytkownika
  const carIdMatch = pathname.match(/^\/cars\/([^/]+)$/);
  const carBuyMatch = pathname.match(/^\/cars\/([^/]+)\/buy$/);

  if (method === "GET" && pathname === "/sse") {
    setupSse(res, req);
    return true;
  }

  if (method === "POST" && pathname === "/register") {
    const body = await readJsonBody<RegisterRequest>(req);
    if (!body || !body.username || !body.password) {
      sendJson(res, 400, { error: "Username i password sa wymagane" });
      return true;
    }

    const user = await getUserByUsername(body.username);
    if (user) {
      sendJson(res, 409, { error: "Uzytkownik o takim username juz istnieje" });
      return true;
    }

    const newUser = await createUser({
      username: body.username,
      password: body.password,
      role: "user",
      balance: 0,
    });

    sendJson(res, 201, toSafeUser(newUser));
    return true;
  }

  if (method === "POST" && pathname === "/login") {
    const body = await readJsonBody<LoginRequest>(req);
    if (!body || !body.username || !body.password) {
      sendJson(res, 400, { error: "Username i password sa wymagane" });
      return true;
    }

    const user = await getUserByUsername(body.username);
    console.log("user:", user);
    console.log("password z formularza:", body.password);
    console.log("password z bazy:", user?.password);

    if (!user || user.password !== body.password) {
      sendJson(res, 401, { error: "Niepoprawne dane logowania" });
      return true;
    }

    setAuthCookie(res, generateToken(user.id));
    sendJson(res, 200, toSafeUser(user));
    return true;
  }

  if (method === "POST" && pathname === "/logout") {
    clearAuthCookie(res);
    sendJson(res, 200, { status: "logged_out" });
    return true;
  }

  if (method === "GET" && pathname === "/users") {
    const currentUser = await getCurrentUser(req);
    console.log("currentUser:", currentUser);
    // brak mozliwosci wejscia przez przegladarke na /users jesli nie jestesmy zalogowani
    if (!currentUser) {
      sendJson(res, 401, { error: "Brak autoryzacji" });
      return true;
    }

    // if (currentUser.role === "admin") {
    //   const users = await getUsers();
    //   sendJson(res, 200, users.map(toSafeUser));
    //   return true;
    // }

    sendJson(res, 200, toSafeUser(currentUser));
    return true;
  }

  if (method === "GET" && pathname === "/admin/users") {
    const currentUser = await getCurrentUser(req);

    if (!currentUser || currentUser.role !== "admin") {
      sendJson(res, 403, { error: "Forbidden" });
      return true;
    }

    const users = await getUsers();
    sendJson(res, 200, users.map(toSafeUser));
    return true;
  }

  if (method === "GET" && userIdMatch) {
    const currentUser = await requireAuth(req, res);

    if (!currentUser) {
      return true;
    }

    const targetUserId = Number(userIdMatch[1]);

    if (currentUser.role !== "admin" && currentUser.id !== targetUserId) {
      sendJson(res, 403, { error: "Brak uprawnien" });
      return true;
    }

    const user = await getUserById(targetUserId);

    if (!user) {
      sendJson(res, 404, { error: "Uzytkownik nie istnieje" });
      return true;
    }

    sendJson(res, 200, toSafeUser(user));
    return true;
  }

  if (method === "POST" && pathname === "/users") {
    const currentUser = await requireAuth(req, res);
    if (!currentUser) {
      return true;
    }

    if (currentUser.role !== "admin") {
      sendJson(res, 403, {
        error: "Tylko admin moze tworzyc uzytkownikow tym endpointem",
      });
      return true;
    }

    const body = await readJsonBody<CreateUserRequest>(req);
    if (!body || !body.username || !body.password) {
      sendJson(res, 400, { error: "Username i password sa wymagane" });
      return true;
    }

    const users = await getUsers();
    if (users.some((entry) => entry.username === body.username)) {
      sendJson(res, 409, { error: "Uzytkownik o takim username juz istnieje" });
      return true;
    }

    const newUser = await createUser({
      username: body.username,
      password: body.password,
      role: "user",
      balance: 0,
    });

    sendJson(res, 201, toSafeUser(newUser));
    return true;
  }

  if ((method === "PUT" || method === "PATCH") && userIdMatch) {
    const currentUser = await requireAuth(req, res);
    if (!currentUser) {
      return true;
    }

    const targetUserId = Number(userIdMatch[1]);
    if (currentUser.role !== "admin" && currentUser.id !== targetUserId) {
      sendJson(res, 403, { error: "Brak uprawnien" });
      return true;
    }

    const body = await readJsonBody<UpdateUserRequest>(req);
    if (!body) {
      sendJson(res, 400, { error: "Niepoprawne dane" });
      return true;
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
      sendJson(res, 404, { error: "Uzytkownik nie istnieje" });
      return true;
    }

    sendJson(res, 200, toSafeUser(updatedUser));
    return true;
  }

  if (method === "DELETE" && userIdMatch) {
    const currentUser = await requireAuth(req, res);
    if (!currentUser) {
      return true;
    }

    const targetUserId = Number(userIdMatch[1]);
    if (currentUser.role !== "admin" && currentUser.id !== targetUserId) {
      sendJson(res, 403, { error: "Brak uprawnien" });
      return true;
    }

    const deleted = await deleteUserById(targetUserId);

    if (!deleted) {
      sendJson(res, 404, { error: "Uzytkownik nie istnieje" });
      return true;
    }

    if (currentUser.id === targetUserId) {
      clearAuthCookie(res);
    }

    sendJson(res, 200, { status: "deleted" });
    return true;
  }

  if (method === "POST" && userFundMatch) {
    const currentUser = await requireAuth(req, res);

    if (!currentUser) {
      return true;
    }

    if (currentUser.role !== "admin") {
      sendJson(res, 403, { error: "Tylko admin moze zasilac konta" });
      return true;
    }

    const body = await readJsonBody<{ amount?: number }>(req);
    const amount = Number(body?.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      sendJson(res, 400, { error: "Kwota musi byc dodatnia liczba" });
      return true;
    }

    const userId = Number(userFundMatch[1]);
    const user = await addUserFunds(userId, amount);

    if (!user) {
      sendJson(res, 404, { error: "Uzytkownik nie istnieje" });
      return true;
    }

    sendJson(res, 200, toSafeUser(user));
    return true;
  }
  // w tym get dodawane jest do obiektu samochodu pole ownerName, które zawiera nazwę właściciela samochodu. W tym celu pobierana jest lista użytkowników, a następnie dla każdego samochodu wyszukiwany jest jego właściciel na podstawie ownerId. Jeśli właściciel zostanie znaleziony, jego nazwa (username) jest przypisywana do pola ownerName, w przeciwnym razie przypisywana jest wartość null.
  // mozna to wykorzystac w frontendzie do wyswietlania nazwy wlasciciela samochodu zamiast samego ownerId, co jest bardziej czytelne dla uzytkownika.
  if (method === "GET" && pathname === "/cars") {
    const cars = await getCars();
    sendJson(res, 200, cars);
    return true;
  }

  if (method === "GET" && carIdMatch) {
    const car = await getCarById(Number(carIdMatch[1]));

    if (!car) {
      sendJson(res, 404, { error: "Samochod nie istnieje" });
      return true;
    }

    sendJson(res, 200, car);
    return true;
  }

  if (method === "POST" && pathname === "/cars") {
    const currentUser = await requireAuth(req, res);
    if (!currentUser) {
      return true;
    }

    const body = await readJsonBody<CreateCarRequest>(req);
    if (!body || !body.model || typeof body.price !== "number") {
      sendJson(res, 400, { error: "Model i price sa wymagane" });
      return true;
    }

    const newCar = await createCar({
      model: body.model,
      price: body.price,
      ownerId:
        currentUser.role === "admin" ? (body.ownerId ?? null) : currentUser.id,
    });

    //  wyczyszczenie usupelnionych danych w formularzu po dodaniu samochodu

    sendJson(res, 201, newCar);
    return true;
  }

  if ((method === "PUT" || method === "PATCH") && carIdMatch) {
    const currentUser = await requireAuth(req, res);

    if (!currentUser) {
      return true;
    }

    const body = await readJsonBody<UpdateCarRequest>(req);

    if (!body) {
      sendJson(res, 400, { error: "Niepoprawne dane" });
      return true;
    }

    const carId = Number(carIdMatch[1]);
    const car = await getCarById(carId);

    if (!car) {
      sendJson(res, 404, { error: "Samochod nie istnieje" });
      return true;
    }

    if (currentUser.role !== "admin" && car.ownerId !== currentUser.id) {
      sendJson(res, 403, { error: "Brak uprawnien" });
      return true;
    }

    const updateData: UpdateCarRequest = {
      model: body.model,
      price: body.price,
    };

    if (currentUser.role === "admin") {
      updateData.ownerId = body.ownerId;
    }

    const updatedCar = await updateCar(carId, updateData);

    sendJson(res, 200, updatedCar);
    return true;
  }

  if (method === "DELETE" && carIdMatch) {
    const currentUser = await requireAuth(req, res);
    if (!currentUser) {
      return true;
    }

    const car = await getCarById(Number(carIdMatch[1]));
    if (!car) {
      sendJson(res, 404, { error: "Samochod nie istnieje" });
      return true;
    }

    if (currentUser.role !== "admin" && car.ownerId !== currentUser.id) {
      sendJson(res, 403, { error: "Brak uprawnien" });
      return true;
    }

    await deleteCarById(car.id);
    sendJson(res, 200, { status: "deleted" });
    return true;
  }

  if (method === "POST" && carBuyMatch) {
    const currentUser = await requireAuth(req, res);

    if (!currentUser) {
      return true;
    }

    try {
      const carId = Number(carBuyMatch[1]);

      const car = await buyCar(carId, currentUser.id);

      broadcastSse({
        event: "car_bought",
        carId: car.id,
        buyerId: currentUser.id,
      });

      sendJson(res, 200, car);
    } catch (error) {
      sendJson(res, 409, {
        error:
          error instanceof Error
            ? error.message
            : "Nie udalo sie kupic samochodu",
      });
    }

    return true;
  }

  return false;
}

async function getCurrentUser(req: IncomingMessage): Promise<User | null> {
  const cookies = parseCookies(req);
  const token = cookies[getAuthCookieName()];
  if (!token) {
    return null;
  }

  const userId = getUserIdFromToken(token);
  if (!userId) {
    return null;
  }
  return await getUserById(userId);
}

async function requireAuth(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<User | null> {
  const currentUser = await getCurrentUser(req);
  if (!currentUser) {
    sendJson(res, 401, { error: "Brak autoryzacji" });
    return null;
  }

  return currentUser;
}

async function readJsonBody<T>(req: IncomingMessage): Promise<T | null> {
  let body = "";

  for await (const chunk of req) {
    body += chunk;
  }

  if (!body) {
    return {} as T;
  }

  try {
    return JSON.parse(body) as T; // zamienia string JSON na obiekt JavaScript typu T
    //  '{"username":"jan","password":"tajne"}'
    // → { username: "jan", password: "tajne" }
  } catch {
    return null;
  }
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: unknown,
): void {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function toSafeUser(user: User): SafeUser {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    balance: user.balance,
  };
}

function setupSse(res: ServerResponse, req: IncomingMessage): void {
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

function broadcastSse(payload: Record<string, unknown>): void {
  const message = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    client.write(message);
  }
}
