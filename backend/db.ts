import pg from "pg";
import {
  Car,
  UpdateCarRequest,
  UpdateUserRequest,
  User,
} from "../shared/types.js";

// PostgreSQL zwraca NUMERIC domyślnie jako string.
// W tym projekcie konwertujemy NUMERIC na number.
pg.types.setTypeParser(1700, (value) => Number(value));

const pool = new pg.Pool({
  host: process.env.DB_HOST ?? "localhost",
  port: Number(process.env.DB_PORT ?? 5432),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

export default pool;

// ========================================
// USERS
// ========================================

export async function getUsers(): Promise<User[]> {
  const result = await pool.query<User>("SELECT * FROM users");

  return result.rows;
}

export async function getUserByUsername(
  username: string,
): Promise<User | null> {
  const result = await pool.query<User>(
    "SELECT * FROM users WHERE username = $1",
    [username],
  );

  return result.rows[0] ?? null;
}

export async function getUserById(id: number): Promise<User | null> {
  const result = await pool.query<User>("SELECT * FROM users WHERE id = $1", [
    id,
  ]);

  return result.rows[0] ?? null;
}

export async function createUser(user: Omit<User, "id">): Promise<User> {
  const result = await pool.query<User>(
    `INSERT INTO users (
       username,
       password,
       role,
       balance
     )
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [user.username, user.password, user.role, user.balance],
  );

  return result.rows[0];
}

export async function updateUser(
  userId: number,
  data: UpdateUserRequest,
): Promise<User | null> {
  const result = await pool.query<User>(
    `UPDATE users
     SET
       username = COALESCE($1, username),
       password = COALESCE($2, password),
       role = COALESCE($3, role),
       balance = COALESCE($4, balance)
     WHERE id = $5
     RETURNING *`,
    [
      data.username ?? null,
      data.password ?? null,
      data.role ?? null,
      data.balance ?? null,
      userId,
    ],
  );

  return result.rows[0] ?? null;
}

export async function deleteUserById(id: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM users WHERE id = $1", [id]);

  return result.rowCount === 1;
}

export async function addUserFunds(
  userId: number,
  amount: number,
): Promise<User | null> {
  const result = await pool.query<User>(
    `UPDATE users
     SET balance = balance + $1
     WHERE id = $2
     RETURNING *`,
    [amount, userId],
  );

  return result.rows[0] ?? null;
}

// ========================================
// CARS
// ========================================

export async function getCars(): Promise<Car[]> {
  const result = await pool.query<Car>(
    `SELECT
       cars.id,
       cars.model,
       cars.price,
       cars.owner_id AS "ownerId",
       users.username AS "ownerName"
     FROM cars
     LEFT JOIN users
       ON cars.owner_id = users.id`,
  );

  return result.rows;
}

export async function getCarById(id: number): Promise<Car | null> {
  const result = await pool.query<Car>(
    `SELECT
       cars.id,
       cars.model,
       cars.price,
       cars.owner_id AS "ownerId",
       users.username AS "ownerName"
     FROM cars
     LEFT JOIN users
       ON cars.owner_id = users.id
     WHERE cars.id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function createCar(car: Omit<Car, "id">): Promise<Car> {
  const result = await pool.query<Car>(
    `INSERT INTO cars (
       model,
       price,
       owner_id
     )
     VALUES ($1, $2, $3)
     RETURNING
       id,
       model,
       price,
       owner_id AS "ownerId"`,
    [car.model, car.price, car.ownerId],
  );

  return result.rows[0];
}

export async function updateCar(
  carId: number,
  data: UpdateCarRequest,
): Promise<Car | null> {
  const result = await pool.query<Car>(
    `UPDATE cars
     SET
       model = COALESCE($1, model),
       price = COALESCE($2, price),
       owner_id = COALESCE($3, owner_id)
     WHERE id = $4
     RETURNING
       id,
       model,
       price,
       owner_id AS "ownerId"`,
    [data.model ?? null, data.price ?? null, data.ownerId ?? null, carId],
  );

  return result.rows[0] ?? null;
}

export async function deleteCarById(id: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM cars WHERE id = $1", [id]);

  return result.rowCount === 1;
}

// ========================================
// CAR PURCHASE TRANSACTION
// ========================================

export async function buyCar(carId: number, buyerId: number): Promise<Car> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Pobieramy i blokujemy samochód na czas transakcji.
    const carResult = await client.query<Car>(
      `SELECT
         id,
         model,
         price,
         owner_id AS "ownerId"
       FROM cars
       WHERE id = $1
       FOR UPDATE`,
      [carId],
    );

    const car = carResult.rows[0];

    if (!car) {
      throw new Error("Samochod nie istnieje");
    }

    if (car.ownerId === buyerId) {
      throw new Error("Nie mozesz kupic swojego samochodu");
    }

    // Pobieramy i blokujemy kupującego.
    const buyerResult = await client.query<User>(
      `SELECT *
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [buyerId],
    );

    const buyer = buyerResult.rows[0];

    if (!buyer) {
      throw new Error("Kupujacy nie istnieje");
    }

    if (buyer.balance < car.price) {
      throw new Error("Niewystarczajace saldo");
    }

    // Odejmujemy pieniądze kupującemu.
    await client.query(
      `UPDATE users
       SET balance = balance - $1
       WHERE id = $2`,
      [car.price, buyerId],
    );

    // Jeśli auto miało właściciela,
    // przekazujemy mu pieniądze.
    if (car.ownerId !== null) {
      await client.query(
        `UPDATE users
         SET balance = balance + $1
         WHERE id = $2`,
        [car.price, car.ownerId],
      );
    }

    // Zmieniamy właściciela samochodu.
    const updatedCarResult = await client.query<Car>(
      `UPDATE cars
         SET owner_id = $1
         WHERE id = $2
         RETURNING
           id,
           model,
           price,
           owner_id AS "ownerId"`,
      [buyerId, carId],
    );

    await client.query("COMMIT");

    return updatedCarResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
