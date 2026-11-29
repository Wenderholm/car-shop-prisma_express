# Car Shop PostgreSQL

Aplikacja Car Shop wykorzystująca Node.js, TypeScript oraz PostgreSQL. Całe środowisko może zostać uruchomione za pomocą Docker Compose.

## Technologie

Projekt wykorzystuje:

- Node.js
- TypeScript
- PostgreSQL 15
- pgAdmin 4
- Docker
- Docker Compose

## Struktura Docker

Po uruchomieniu projektu Docker Compose uruchamia trzy kontenery:

| Kontener            | Opis              | Port   |
| ------------------- | ----------------- | ------ |
| `car_shop_app`      | Aplikacja Node.js | `3000` |
| `car_shop_postgres` | Baza PostgreSQL   | `5432` |
| `car_shop_pgadmin`  | Panel pgAdmin     | `5050` |

Komunikacja między kontenerami odbywa się przez wewnętrzną sieć Docker Compose.

Aplikacja łączy się z PostgreSQL przy użyciu nazwy serwisu:

```text
postgres:5432
```

Nie używa `localhost`, ponieważ wewnątrz kontenera `localhost` wskazywałby na sam kontener aplikacji.

## Wymagania

Przed uruchomieniem projektu należy zainstalować:

- Docker Desktop
- Docker Compose

Można sprawdzić instalację poleceniami:

```bash
docker --version
docker compose version
```

## Konfiguracja zmiennych środowiskowych

W głównym katalogu projektu należy utworzyć plik `.env`:

```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_DB=mydb
POSTGRES_PORT=5432

PGADMIN_EMAIL=admin@admin.com
PGADMIN_PASSWORD=admin
PGADMIN_PORT=5050

APP_PORT=3000
```

Plik `.env` nie powinien być przechowywany w publicznym repozytorium.

## Uruchomienie projektu

Aby zbudować obrazy i uruchomić wszystkie kontenery:

```bash
docker compose up -d --build
```

Opcja `--build` powoduje przebudowanie obrazów aplikacji oraz PostgreSQL.

Opcja `-d` uruchamia kontenery w tle.

Status kontenerów można sprawdzić poleceniem:

```bash
docker compose ps
```

Powinny działać trzy kontenery:

```text
car_shop_app
car_shop_postgres
car_shop_pgadmin
```

PostgreSQL powinien posiadać status:

```text
healthy
```

## Dostęp do aplikacji

Po uruchomieniu kontenerów aplikacja jest dostępna pod adresem:

```text
http://localhost:3000
```

### Przykładowi użytkownicy aplikacji

Dane użytkowników są dodawane podczas pierwszej inicjalizacji bazy przez plik
`database/init.sql`.

| Użytkownik | Hasło | Rola |
|---|---|---|
| `Roman` | `password123` | `user` |
| `Xawier` | `securepass` | `user` |
| `Admin` | `adminpass` | `admin` |

## Dostęp do pgAdmin

Panel pgAdmin jest dostępny pod adresem:

```text
http://localhost:5050
```

Dane logowania są pobierane z `.env`.

Domyślne dane:

```text
Email: admin@admin.com
Hasło: admin
```

### Pierwsze połączenie pgAdmin z PostgreSQL

Przy pierwszym uruchomieniu należy zarejestrować serwer PostgreSQL w pgAdmin.

W pgAdmin należy wybrać:

```text
Servers
→ Register
→ Server
```

W zakładce `General` można podać dowolną nazwę, np.:

```text
Car Shop
```

W zakładce `Connection`:

```text
Host name/address: postgres
Port: 5432
Maintenance database: mydb
Username: postgres
Password: postgres
```

Należy zaznaczyć opcję zapisania hasła.

Połączenie jest zapisywane w wolumenie `pgadmin_data`, dlatego nie trzeba konfigurować go ponownie po zwykłym restarcie kontenerów.

## Inicjalizacja bazy danych

Projekt posiada plik:

```text
database/init.sql
```

Podczas pierwszego tworzenia bazy PostgreSQL skrypt jest automatycznie wykonywany.

Tworzy tabele:

```text
users
cars
```

oraz dodaje początkowe dane testowe.

Obraz PostgreSQL jest tworzony przez:

```text
database/Dockerfile
```

który kopiuje `init.sql`:

```dockerfile
FROM postgres:15-alpine

COPY init.sql /docker-entrypoint-initdb.d/init.sql
```

Skrypty znajdujące się w:

```text
/docker-entrypoint-initdb.d/
```

są wykonywane tylko podczas pierwszej inicjalizacji pustej bazy.

## Sprawdzanie tabel

Tabele można sprawdzić bezpośrednio z terminala:

```bash
docker exec -it car_shop_postgres \
  psql -U postgres -d mydb -c "\dt"
```

Dane użytkowników:

```bash
docker exec -it car_shop_postgres \
  psql -U postgres -d mydb -c "SELECT * FROM users;"
```

Dane samochodów:

```bash
docker exec -it car_shop_postgres \
  psql -U postgres -d mydb -c "SELECT * FROM cars;"
```

## Logi

Logi aplikacji:

```bash
docker compose logs app
```

Logi PostgreSQL:

```bash
docker compose logs postgres
```

Logi pgAdmin:

```bash
docker compose logs pgadmin
```

Śledzenie logów na żywo:

```bash
docker compose logs -f
```

## Zatrzymanie projektu

Aby zatrzymać i usunąć kontenery:

```bash
docker compose down
```

Dane PostgreSQL i konfiguracja pgAdmin pozostaną zapisane w wolumenach.

Projekt można później ponownie uruchomić:

```bash
docker compose up -d
```

## Usunięcie kontenerów razem z danymi

Aby usunąć kontenery oraz wolumeny:

```bash
docker compose down -v
```

UWAGA: polecenie usuwa dane PostgreSQL oraz zapisaną konfigurację pgAdmin.

Po ponownym uruchomieniu:

```bash
docker compose up -d --build
```

PostgreSQL utworzy nową bazę i ponownie wykona `init.sql`.

## Ponowne wykonanie init.sql

Jeśli `init.sql` został zmieniony, ale istnieje już wolumen PostgreSQL, skrypt nie zostanie wykonany ponownie.

Aby utworzyć bazę od początku bez usuwania konfiguracji pgAdmin:

```bash
docker compose down
docker volume rm car-shop-postgresql_postgres_data
docker compose build --no-cache postgres
docker compose up -d
```

UWAGA: spowoduje to usunięcie wszystkich danych znajdujących się w bazie PostgreSQL.

## Struktura plików Docker

```text
car-shop-postgresql/
├── backend/
├── frontend/
├── shared/
│
├── database/
│   ├── Dockerfile
│   └── init.sql
│
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
├── .env
├── package.json
└── package-lock.json
```

## Dockerfile aplikacji

Główny `Dockerfile` odpowiada za zbudowanie aplikacji:

```dockerfile
FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci

COPY . .

RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
```

## Komunikacja kontenerów

Aplikacja nie łączy się z PostgreSQL przez `localhost`.

W Docker Compose hostem bazy jest nazwa serwisu:

```text
postgres
```

Przykładowa konfiguracja:

```text
DB_HOST=postgres
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=mydb
```

Schemat komunikacji:

```text
Przeglądarka
     │
     │ localhost:3000
     ▼
car_shop_app
     │
     │ postgres:5432
     ▼
car_shop_postgres

Przeglądarka
     │
     │ localhost:5050
     ▼
car_shop_pgadmin
     │
     │ postgres:5432
     ▼
car_shop_postgres
```

## Najważniejsze polecenia

Uruchomienie całego projektu:

```bash
docker compose up -d --build
```

Sprawdzenie statusu:

```bash
docker compose ps
```

Wyświetlenie logów:

```bash
docker compose logs -f
```

Zatrzymanie:

```bash
docker compose down
```

Całkowite wyczyszczenie wraz z bazą:

```bash
docker compose down -v
```
