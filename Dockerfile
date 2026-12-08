FROM node:22-bookworm-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=5000
COPY backend/package*.json ./backend/
COPY backend/prisma ./backend/prisma
WORKDIR /app/backend
RUN npm ci --omit=dev
COPY backend/ ./
COPY --from=frontend-build /app/frontend/build /app/frontend/build
EXPOSE 5000
CMD ["sh", "-c", "npx prisma migrate deploy --schema prisma/neon.prisma && node server.js"]
