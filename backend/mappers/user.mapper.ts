import { User as PrismaUser } from "../../generated/prisma/client.js";
import { User } from "../../shared/types.js";

export function toUser(user: PrismaUser): User {
  return {
    id: user.id,
    username: user.username,
    password: user.password,
    role: user.role as User["role"],
    balance: Number(user.balance),
  };
}
