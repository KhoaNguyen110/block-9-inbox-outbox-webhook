# Một image dùng chung cho api, worker và mock-llm; mỗi service chỉ khác lệnh chạy (xem docker-compose.yml).
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY shared ./shared
COPY services ./services
COPY db/002_video_library.sql ./db/
# Đặc tả OpenAPI: API phục vụ ở /openapi.json và Swagger UI ở /docs
COPY docs/openapi.yaml docs/openapi-mock-llm.yaml ./docs/
