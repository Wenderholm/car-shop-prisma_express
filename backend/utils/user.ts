import type { SafeUser, User } from "../../shared/types.js";

export function toSafeUser(user: User): SafeUser {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    balance: user.balance,
  };
}
