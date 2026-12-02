FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY server.js admissions.js assistant.js courses.js schema.sql ./
COPY public/ ./public/
CMD ["node", "server.js"]
