import type { SafeUser } from "../../shared/types.js";

let currentUser: SafeUser | null = null;

// funkcje do pobierania i ustawiania aktualnego uzytkownika w pamieci przegladarki
export function getCurrentUser(): SafeUser | null {
  return currentUser;
}

export function setCurrentUser(user: SafeUser | null): void {
  currentUser = user;
}
