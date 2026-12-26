# better-sqlite3 là native module, nên dùng base image Debian (glibc) thay vì
# Alpine (musl) để tối đa khả năng dùng được prebuilt binary thay vì phải tự
# biên dịch trên thiết bị ARM yếu.
#
# Image được chia layer để giảm lượng server phải tải và ghi xuống eMMC mỗi lần
# deploy (xem mục "Giảm dung lượng image" trong docs/infra-deploy.md): layer
# node_modules chỉ đổi khi package-lock.json đổi, nên lần deploy chỉ sửa code
# chỉ phải tải layer code và kết quả build, nhỏ hơn nhiều.

FROM node:22-bookworm-slim AS base
WORKDIR /app

# Toàn bộ dependency (kể cả devDependencies) để build.
FROM base AS deps
# Toolchain build phòng trường hợp không có prebuilt binary cho kiến trúc máy chủ.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci

# Chỉ dependency cần lúc chạy. prisma (migrate deploy), tsx (seed), dotenv
# (prisma7.config.ts) và @serwist/turbopack (next.config.ts) nằm trong
# dependencies vì container cần chúng khi chạy, không chỉ lúc build.
FROM base AS prod-deps
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
# .next/cache chỉ dùng để build nhanh hơn, app chạy không cần, nên xoá ngay
# trong bước build để không lọt vào image.
RUN npm run build && rm -rf .next/cache

FROM base AS runner
ENV NODE_ENV=production
# openssl để Prisma nhận diện được libssl. Nhắc việc chạy bằng Node
# (scripts/notify-scheduler.mjs) nên không cần cài cron hay curl nữa.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

# Layer lớn nhất, ít thay đổi: đặt trước để được dùng lại giữa các lần deploy.
COPY --from=prod-deps /app/node_modules ./node_modules

# Các layer nhỏ, đổi theo code. Chỉ copy đúng những gì cần lúc chạy:
# - prisma/, prisma7.config.ts: migrate deploy và seed khi container khởi động
# - src/generated: Prisma client mà prisma/seed.ts import
# - src/lib/notify-schedule.mjs: scripts/notify-scheduler.mjs import
# - next.config.ts, public/, .next/: next start
COPY --from=builder /app/package.json /app/next.config.ts /app/prisma7.config.ts /app/tsconfig.json ./
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/src/generated ./src/generated
COPY --from=builder /app/src/lib/notify-schedule.mjs ./src/lib/notify-schedule.mjs
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
RUN mkdir -p /app/data && chmod +x /app/scripts/entrypoint.sh

EXPOSE 3000

CMD ["/app/scripts/entrypoint.sh"]
