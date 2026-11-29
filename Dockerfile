FROM node:22-alpine

WORKDIR /app

# Najpierw kopiujemy pliki zależności
COPY package.json package-lock.json ./

# Instalujemy zależności
RUN npm ci

# Kopiujemy cały projekt
COPY . .

# Budujemy TypeScript i frontend
RUN npm run build

# Port Twojej aplikacji
EXPOSE 3000

# Uruchamiamy aplikację
CMD ["node", "--watch", "dist/backend/index.js"]