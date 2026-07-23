import type { ApiErrorResponse } from "../../../shared/types.js";

const API_BASE_URL = "http://localhost:3000";

export interface ApiRequestOptions extends RequestInit {}

export function getApiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

export function getErrorMessage(
  error: unknown,
  fallback = "Wystąpił błąd aplikacji.",
): string {
  // forntend nie moze odczytac odpowiedzi z backendu, bo np. backend nie dziala, brak polaczenia z serwerem
  if (error instanceof TypeError) {
    return "Brak połączenia z serwerem lub serwer nie działa.";
  }
  // backend zwraca odpowiedz z bledem w formacie JSON, np. { "error": "Nie znaleziono użytkownika" }
  // zmianiane przez apiRequest, ktora rzuca Error z wiadomoscia z backendu, jesli odpowiedz nie jest ok
  if (error instanceof Error) {
    return error.message || fallback;
  }

  return fallback;
}

// funkcja do wykonywania zapytan do backendu, np. GET /cars, POST /cars, PUT /users/:id itp.
// zwraca odpowiedz z backendu w formacie JSON, lub null jesli odpowiedz jest pusta
// rzuca Error z wiadomoscia z backendu, jesli odpowiedz nie jest ok
// credentials: "include" oznacza, ze przegladarka wysyla ciasteczka z sesja do backendu, aby backend mogl sprawdzic czy uzytkownik jest zalogowany
export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T | null> {
  const response = await fetch(getApiUrl(path), {
    credentials: init.credentials ?? "include",
    ...init,
  });

  const text = await response.text();
  if (!response.ok) {
    let backendMessage: string | undefined;
    try {
      // backend zwraca odpowiedz z bledem w formacie JSON, np. { "error": "Nie znaleziono użytkownika" }
      // parsujemy odpowiedz z backendu i sprawdzamy czy zawiera pole "error", jesli tak to ustawiamy backendMessage na wartosc tego pola
      // w przeciwnym razie backendMessage pozostaje undefined i rzucamy Error z fallbackowa wiadomoscia
      const parsed = JSON.parse(text);
      //
      backendMessage =
        parsed && typeof parsed === "object" && "error" in parsed
          ? parsed.error
          : undefined;
    } catch {
      /* non-JSON body */
    }
    throw new Error(backendMessage || `Błąd HTTP ${response.status}`);
  }

  if (!text) return null;
  return JSON.parse(text) as T;
}
