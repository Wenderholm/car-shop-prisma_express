import { loadProfile, logout } from "./features/auth.js";
import { loadCars, loadOwnerOptions } from "./features/cars.js";
import { loadAdminUsers } from "./features/users.js";
import { showView } from "./ui/navigation.js";

export function route(): void {
  // pobiera aktualny hash z adresu URL lub ustawia domyślny hash na "#home"
  //#home itp pobierane sa z linków w menu, np. <a href="#home">Home</a>
  // w zalezenosci co zostanie klikniete w menu, to zostanie ustawiony odpowiedni hash w adresie URL
  const hash = window.location.hash || "#home";
  // nacisniecie na link w menu powoduje zmiane hash w adresie URL, a nastepnie wywolanie funkcji route() i przekazanie do niej aktualnego hash
  const viewId = `${hash.substring(1)}-view`;

  if (hash === "#logout") {
    void logout();
    return;
  }
  // powoduje ukrycie wszystkich widoków i pokazanie tylko tego, który odpowiada aktualnemu hash w adresie URL
  showView(viewId);

  // w zaleznosci od aktualnego widoku, wywoluje odpowiednie funkcje do zaladowania danych i wyswietlenia ich w widoku
  if (viewId === "profile-view") {
    void loadProfile();
  }

  if (viewId === "cars-view") {
    void loadCars("cars-list");
    void loadOwnerOptions();
  }

  if (viewId === "buy-view") {
    void loadCars("cars-list-buy", false, false);
  }

  if (viewId === "admin-view") {
    void loadAdminUsers();
  }
}
