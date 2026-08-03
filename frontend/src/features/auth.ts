import { getRequiredElement } from "../dom.js";
import { apiRequest, getErrorMessage } from "../services/api.js";
import { getCurrentUser, setCurrentUser } from "../state.js";
import type { SafeUser } from "../../../shared/types.js";
import { showMessage } from "../ui/feedback.js";
import { renderNav } from "../ui/navigation.js";

// opis auth.ts - odpowiedzialny jest za
// sprawdzenie autoryzacji uzyrkownika -> loadCurrentUser()
// zaladowanie profilu uzytkownika -> loadProfile()
// rejestracja nasluchiwania formularzy logowania, rejestracji i aktualizacji profilu -> registerAuthFormListeners()
// wylogowanie uzytkownika -> logout()

export async function loadCurrentUser(): Promise<void> {
  try {
    //ustawiamy aktualnego uzytkownika w pamieci przegladarki
    const user = await apiRequest<SafeUser>("/users");
    setCurrentUser(user);
  } catch {
    setCurrentUser(null);
  }
  renderNav();
}

export async function loadProfile(): Promise<void> {
  const currentUser = getCurrentUser();
  if (!currentUser) {
    return;
  }

  try {
    const profile = await apiRequest<SafeUser>(`/users/${currentUser.id}`);
    if (profile) {
      getRequiredElement<HTMLDivElement>("profile-info").innerText =
        `Username: ${profile.username}\nSaldo: ${profile.balance}`;
    }
  } catch (error) {
    showMessage(
      getErrorMessage(error, "Błąd przy pobieraniu profilu"),
      "error",
    );
  }
}
// formularz logowania i rejestracji
export function registerAuthFormListeners(): void {
  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const username =
        getRequiredElement<HTMLInputElement>("loginUsername").value;
      const password =
        getRequiredElement<HTMLInputElement>("loginPassword").value;

      try {
        await apiRequest<SafeUser>("/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        });
        // resetujemy formularz po zalogowaniu HTMLFormElement pozwala na wywołanie metody reset() tylko wtedy, gdy element jest formularzem, dlatego sprawdzamy instancję
        if (loginForm instanceof HTMLFormElement) {
          loginForm.reset();
        }
        showMessage("Zalogowano pomyślnie", "success");

        await loadCurrentUser();
        window.location.hash = "#home";
      } catch (error) {
        showMessage(getErrorMessage(error, "Błąd logowania"), "error");
      }
    });
  }

  const registerForm = document.getElementById("registerForm");
  if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const username =
        getRequiredElement<HTMLInputElement>("regUsername").value;
      const password =
        getRequiredElement<HTMLInputElement>("regPassword").value;

      try {
        await apiRequest<SafeUser>("/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        });

        if (registerForm instanceof HTMLFormElement) {
          registerForm.reset();
        }
        showMessage(
          "Rejestracja powiodła się, możesz się zalogować",
          "success",
        );
        window.location.hash = "#login";
      } catch (error) {
        showMessage(getErrorMessage(error, "Błąd rejestracji"), "error");
      }
    });
  }

  // obsługa formularza aktualizacji profilu
  const profileForm = document.getElementById("profileForm");
  if (profileForm) {
    profileForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const currentUser = getCurrentUser();
      if (!currentUser) {
        showMessage("Brak zalogowanego użytkownika", "error");
        return;
      }

      const newUsername =
        getRequiredElement<HTMLInputElement>("newUsername").value;
      const newPassword =
        getRequiredElement<HTMLInputElement>("newPassword").value;

      if (newUsername.trim() === "" || newPassword.trim() === "") {
        showMessage("Wszystkie pola są wymagane", "error");
        return;
      }

      try {
        await apiRequest<SafeUser>(`/users/${currentUser.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: newUsername,
            password: newPassword,
          }),
        });

        if (profileForm instanceof HTMLFormElement) {
          profileForm.reset();
        }

        showMessage("Profil zaktualizowany", "success");
        await loadCurrentUser();
        await loadProfile();
      } catch (error) {
        showMessage(
          getErrorMessage(error, "Błąd aktualizacji profilu"),
          "error",
        );
      }
    });
  }
}

export async function logout(): Promise<void> {
  try {
    await apiRequest<{ status: string }>("/auth/logout", { method: "POST" });
  } catch {
    // UI czyścimy nawet wtedy, gdy serwer nie odpowiedział.
  }

  setCurrentUser(null);
  renderNav();
  showMessage("Wylogowano");
  window.location.hash = "#home";
}
