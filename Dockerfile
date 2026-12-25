# Front de Foodies para correr en tu máquina con docker compose (ver README.md).
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# environment.prod.ts apunta al dominio real; acá los dos hosts son localhost:4200.
RUN cp src/environments/environment.ts src/environments/environment.prod.ts && npm run build

FROM caddy:2-alpine
COPY docker/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist/foodies-front/browser /srv
