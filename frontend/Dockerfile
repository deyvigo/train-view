# Dependencias (capa cacheada mientras no cambien los package*.json)
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Controles de calidad: tipos y formato. Falla el build si algo no cumple.
FROM deps AS check
COPY . .
RUN npm run typecheck && npm run format:check

# Pruebas unitarias. Falla el build si alguna no pasa.
FROM deps AS test
COPY . .
RUN npm test

# Construye la aplicación
FROM deps AS build
COPY . .
RUN npm run build

# Sirve los archivos estáticos con nginx
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
