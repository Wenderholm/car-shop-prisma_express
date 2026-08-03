import {
  Car,
  CarWithOwnerName,
  UpdateCarRequest,
  UpdateUserRequest,
  User,
} from "../shared/types.js";
import { toUser } from "./mappers/user.mapper.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { toCar, toCarWithOwner } from "./mappers/car.mapper.js";
import users from "./routes/users.js";
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({
  adapter,
});

// ========================================
// USERS
// ========================================

export async function getUsers(): Promise<User[]> {
  const result = await prisma.user.findMany();
  console.log(users);
  return result.map(toUser);
}

export async function getUserByUsername(
  username: string,
): Promise<User | null> {
  const result = await prisma.user.findUnique({
    where: { username },
  });

  return result ? toUser(result) : null;
}

export async function getUserById(id: number): Promise<User | null> {
  const result = await prisma.user.findUnique({
    where: { id },
  });

  return result ? toUser(result) : null;
}

export async function createUser(user: Omit<User, "id">): Promise<User> {
  const result = await prisma.user.create({
    data: {
      username: user.username,
      password: user.password,
      role: user.role,
      balance: user.balance,
    },
  });

  return toUser(result);
}

export async function updateUser(
  userId: number,
  data: UpdateUserRequest,
): Promise<User | null> {
  const result = await prisma.user.update({
    where: { id: userId },
    data: {
      username: data.username ?? undefined,
      password: data.password ?? undefined,
      role: data.role ?? undefined,
      balance: data.balance ?? undefined,
    },
  });

  return result ? toUser(result) : null;
}

export async function deleteUserById(id: number): Promise<boolean> {
  const result = await prisma.user.delete({
    where: { id },
  });

  return result ? true : false;
}

export async function addUserFunds(
  userId: number,
  amount: number,
): Promise<User | null> {
  const result = await prisma.user.update({
    where: { id: userId },
    data: {
      balance: {
        increment: amount,
      },
    },
  });

  return result ? toUser(result) : null;
}

// ========================================
// CARS
// ========================================

export async function getCars(): Promise<Car[]> {
  const result = await prisma.car.findMany({
    include: {
      owner: {
        select: {
          username: true,
        },
      },
    },
  });

  return result.map(toCarWithOwner);
}

export async function getCarById(id: number): Promise<CarWithOwnerName | null> {
  const result = await prisma.car.findUnique({
    where: { id },
    include: {
      owner: {
        select: {
          username: true,
        },
      },
    },
  });

  return result ? toCarWithOwner(result) : null;
}

export async function createCar(car: Omit<Car, "id">): Promise<Car> {
  const result = await prisma.car.create({
    data: {
      model: car.model,
      price: car.price,
      ownerId: car.ownerId,
    },
  });

  return toCar(result);
}

export async function updateCar(
  carId: number,
  data: UpdateCarRequest,
): Promise<Car | null> {
  const result = await prisma.car.update({
    where: { id: carId },
    data: {
      model: data.model ?? undefined,
      price: data.price ?? undefined,
      ownerId: data.ownerId ?? undefined,
    },
  });

  return result ? toCar(result) : null;
}

export async function deleteCarById(id: number): Promise<boolean> {
  const result = await prisma.car.delete({
    where: { id },
  });

  return result ? true : false;
}

// ========================================
// CAR PURCHASE TRANSACTION
// ========================================

export async function buyCar(carId: number, buyerId: number): Promise<Car> {
  return prisma.$transaction(async (tx) => {
    // Blokujemy samochód
    const cars = await tx.$queryRaw<
      {
        id: number;
        model: string;
        price: number;
        ownerId: number | null;
      }[]
    >`
      SELECT
        id,
        model,
        price,
        owner_id AS "ownerId"
      FROM cars
      WHERE id = ${carId}
      FOR UPDATE
    `;

    const car = cars[0];

    if (!car) {
      throw new Error("Samochód nie istnieje");
    }

    if (car.ownerId === buyerId) {
      throw new Error("Nie możesz kupić swojego samochodu");
    }

    // Blokujemy kupującego
    const buyers = await tx.$queryRaw<
      {
        id: number;
        balance: number;
      }[]
    >`
      SELECT id, balance
      FROM users
      WHERE id = ${buyerId}
      FOR UPDATE
    `;

    const buyer = buyers[0];

    if (!buyer) {
      throw new Error("Kupujący nie istnieje");
    }

    if (buyer.balance < car.price) {
      throw new Error("Niewystarczające saldo");
    }

    await tx.user.update({
      where: { id: buyerId },
      data: {
        balance: {
          decrement: car.price,
        },
      },
    });

    if (car.ownerId !== null) {
      await tx.user.update({
        where: { id: car.ownerId },
        data: {
          balance: {
            increment: car.price,
          },
        },
      });
    }

    const updatedCar = await tx.car.update({
      where: { id: carId },
      data: {
        ownerId: buyerId,
      },
    });

    return toCar(updatedCar);
  });
}

export default prisma;
