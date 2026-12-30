# Giai đoạn 1: build giao diện. Giai đoạn 2: chỉ giữ backend và bản build.
FROM node:22-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:22-slim
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/ ./
COPY --from=frontend /app/frontend/dist /app/frontend/dist
RUN mkdir /data && chown node:node /data
USER node
ENV TURSO_DATABASE_URL=file:/data/cre_hint.db
EXPOSE 3000
HEALTHCHECK --interval=10s --start-period=20s CMD node -e "fetch('http://localhost:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
# Lần đầu (chưa có CSDL) thì nạp dữ liệu mẫu và in mật khẩu demo ra log.
CMD ["sh", "-c", "[ -f /data/cre_hint.db ] || node seed.js; exec node server.js"]
