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

# Ejecuta los tests y guarda el reporte JUnit y el código de salida.
# No falla el build: así el reporte siempre se puede extraer.
FROM deps AS test-run
COPY . .
RUN mkdir /out \
    && (npm run test:ci; echo $? > /out/exit-code); true
RUN node scripts/test-summary.mjs /out/test-results.xml /out/summary.md

# Solo contiene el reporte, para extraerlo con "docker build --output".
FROM scratch AS test-report
COPY --from=test-run /out /

# Construye la aplicación
FROM deps AS build
COPY . .
RUN npm run build

# Sirve los archivos estáticos con nginx
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
