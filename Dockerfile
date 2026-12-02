FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY server.js api.js storage.js admissions.js assistant.js courses.js schema.sql students.js request-limits.js ./
COPY migrations/ ./migrations/
COPY public/ ./public/
CMD ["node", "server.js"]
