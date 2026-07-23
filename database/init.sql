CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user',
    balance NUMERIC(12, 2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cars (
    id SERIAL PRIMARY KEY,
    model VARCHAR(100) NOT NULL,
    price NUMERIC(12, 2) NOT NULL,
    owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL
);


-- Dane początkowe użytkowników

INSERT INTO users (username, password, role, balance)
VALUES
    ('Roman', 'password123', 'user', 10000.00),
    ('Xawier', 'securepass', 'user', 20000.00),
    ('Admin', 'adminpass', 'admin', 0.00);


-- Dane początkowe samochodów

INSERT INTO cars (model, price, owner_id)
VALUES
    ('Toyota Camry', 20000.00, 1),
    ('Honda Civic', 18000.00, 2),
    ('Ford Mustang', 30000.00, 1),
    ('Chevrolet Malibu', 22000.00, 2),
    ('Nissan Altima', 21000.00, 1);