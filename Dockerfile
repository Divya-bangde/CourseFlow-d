FROM node:24-bookworm-slim AS assets
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY components/ ./components/
COPY landing/ ./landing/
COPY scripts/build-landing.mjs ./scripts/
COPY courses.js tsconfig.json ./
COPY public/ ./public/
RUN npm run build:landing

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY server.js api.js storage.js admissions.js assistant.js courses.js schema.sql students.js request-limits.js ./
COPY migrations/ ./migrations/
COPY --from=assets /app/public/ ./public/
CMD ["node", "server.js"]
