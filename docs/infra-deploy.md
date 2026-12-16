# Hạ tầng, deploy và CI

Server, Cloudflare Tunnel, Docker, GitHub Actions và webhook tự deploy.

### Phase 0: Hạ tầng mạng (hoàn thành)
Server: TV box ARM64 (hostname `tvbox`), chạy Ubuntu 26.04, RAM 1.9GB, đã có Docker sẵn với vài container khác (webrtc app, Portainer, Samba). Domain `web-rtc.cloud` quản lý qua Cloudflare.

Đã tận dụng tunnel Cloudflare có sẵn tên **web-rtc** (chạy dạng systemd service trực tiếp trên host, không phải trong Docker, cấu hình route quản lý qua dashboard Cloudflare chứ không qua file config trên server), thay vì tạo tunnel mới. Đã thêm route mới:

- Hostname: `app.web-rtc.cloud`
- Service: HTTP
- URL: `localhost:3001`

Đã test bằng container nginx tạm publish port `3001:80`, xác nhận `https://app.web-rtc.cloud` chạy thông suốt từ internet. Container test đã được dọn dẹp.

**Lưu ý quan trọng cho Phase 9:** vì tunnel chạy ở host (không phải Docker network), app Next.js khi deploy phải publish port ra host đúng `3001` (ví dụ `-p 3001:3000` trong docker-compose) để khớp với route đã cấu hình. Port `3000`, `80`, `8080`, `9000`, `445` trên host đã bị các container khác chiếm, tránh dùng.

### Phase 9: Đóng gói Docker và deploy
Chỉ có docker-compose cho **app** (không có service cloudflared), vì ở Phase 0 đã xác định tunnel Cloudflare chạy dạng systemd service trực tiếp trên host, không phải Docker — app chỉ cần publish đúng port `3001:3000` ra host để khớp route đã cấu hình.

- [Dockerfile](../Dockerfile): multi-stage build trên base image `node:22-bookworm-slim` (Debian, không dùng Alpine) vì `better-sqlite3` là native module, Debian/glibc có khả năng cao hơn tải được prebuilt binary thay vì phải tự biên dịch trên con chip ARM yếu của TV box; nếu không có prebuilt binary thì vẫn có `python3 make g++` trong stage build để tự compile. Stage cuối copy toàn bộ `node_modules` (kể cả devDependencies) thay vì dùng Next.js `output: standalone`, vì cơ chế tracing file của standalone mode không đáng tin cậy với native module — đổi lấy image to hơn một chút để tránh thiếu dependency lúc chạy thật.
- [docker-compose.yml](../docker-compose.yml): map `./data:/app/data` để file SQLite không mất khi container restart/update, `DATABASE_URL` trỏ vào `/app/data/prod.db`. Container chạy as root (không tạo non-root user) để tránh vấn đề quyền ghi vào bind mount từ host — chấp nhận đánh đổi này vì đây là app cá nhân/gia đình sau Cloudflare Tunnel, không phải dịch vụ public đa người dùng.
- Container tự chạy `prisma migrate deploy` trước khi start mỗi lần container khởi động (an toàn, idempotent). Lệnh `prisma db seed` KHÔNG tự chạy — phải chạy tay một lần sau khi deploy để tránh seed lại dữ liệu ngoài ý muốn.
- [.env.production.example](../.env.production.example): template cho file `.env.production` thật sẽ tạo trên server (không commit), gồm `DATABASE_URL`, `NEXTAUTH_SECRET` (phải tạo secret mới, không dùng lại bản dev), `NEXTAUTH_URL=https://app.web-rtc.cloud`, `SEED_USERS`.

**Giới hạn đã biết:** không test build Docker được ngay trên máy đang code (Docker Desktop không khởi động được, WSL2 backend bị dừng — khả năng do môi trường sandbox phiên này không hỗ trợ nested virtualization). Đã bù lại bằng cách: review kỹ logic Dockerfile, và chạy `docker compose config` (không cần daemon) để xác nhận cú pháp docker-compose.yml hợp lệ, resolve đúng toàn bộ biến môi trường và volume. YAML của GitHub Actions workflow cũng đã validate bằng `python -c "import yaml..."`.

#### Cập nhật kiến trúc deploy: build qua GitHub Actions thay vì build trên server

Theo cùng mẫu [.github/workflows/main.yml của repo webrtc-angular](https://github.com/AnnPTit/webrtc-angular/blob/main/.github/workflows/main.yml) đang dùng cho các app khác, đã đổi sang: GitHub Actions build + push image lên Docker Hub (namespace `anptit2003`, dùng QEMU + Buildx để build `linux/arm64` ngay trên runner `ubuntu-latest`), server chỉ việc `docker compose pull` thay vì tự build. Lý do đổi: nhất quán với quy trình CI/CD sẵn có, và né được việc build native module (`better-sqlite3`) trên con chip ARM yếu của TV box mỗi lần deploy.

- [.github/workflows/main.yml](../.github/workflows/main.yml): trigger khi push vào `main`, build + push 2 tag (`latest` và tag theo `github.sha`), sau đó gọi một webhook để server tự deploy (bước "Trigger deploy on server", giống repo webrtc-angular).
- [docker-compose.yml](../docker-compose.yml) đã đổi `build: .` thành `image: anptit2003/english-learning-app:latest`.
- **Cần bạn tự thiết lập (tôi không có thông tin/quyền truy cập):**
  - Secrets trong GitHub repo này: `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN` (giống repo webrtc-angular), và `DEPLOY_WEBHOOK_URL` + `DEPLOY_WEBHOOK_TOKEN` cho endpoint deploy riêng của app này (webrtc-angular dùng `deploy.web-rtc.cloud/hooks/deploy-frontend`, app này cần một endpoint khác, ví dụ `deploy.web-rtc.cloud/hooks/deploy-english-app`, trỏ tới script chạy `docker compose pull && docker compose up -d` cho đúng thư mục project trên server).
  - File `Dockerfile` vẫn giữ nguyên (CI dùng chính Dockerfile này để build), không cần sửa gì thêm trừ khi muốn tối ưu thêm sau này.

#### Hướng dẫn deploy (chạy trên server Ubuntu, một lần đầu tiên)

**Quan trọng: KHÔNG git clone cả repo lên server.** Vì image đã được build sẵn và push lên Docker Hub qua CI, server chỉ cần đúng 2 file nhỏ (`docker-compose.yml` và `.env.production`), không cần source code — tiết kiệm dung lượng ROM vốn rất hạn chế của con TV box này. Đây cũng chính là cách các app khác (webrtc-angular, v.v.) đang được deploy: chỉ có một `docker-compose.yml` chung tại `/root/hass/portainer/compose/1`, server không giữ source code của app nào cả.

```bash
mkdir -p /root/english-learning-app
cd /root/english-learning-app

# Tạo docker-compose.yml y hệt file trong repo (copy nội dung từ docker-compose.yml)
nano docker-compose.yml

# Tạo .env.production, điền giá trị thật (NEXTAUTH_SECRET tạo bằng: openssl rand -base64 32)
nano .env.production

# Pull image đã build sẵn từ Docker Hub và chạy
docker compose pull
docker compose up -d

# Theo dõi log, đảm bảo migration chạy xong và server start thành công
docker compose logs -f app

# Seed tài khoản gia đình (chỉ chạy một lần)
docker compose exec app npx prisma db seed

# Kiểm tra health check ngay trên server
curl http://localhost:3001/api/health
```

Sau đó mở `https://app.web-rtc.cloud` từ trình duyệt để kiểm tra từ bên ngoài, thử đăng nhập, và trên iPhone thử bấm Share → "Thêm vào MH chính" để test PWA thật.

Từ lần sau, mỗi khi push code mới vào `main`, GitHub Actions tự build + push image + gọi webhook `deploy-english-app` (xem bên dưới) để server tự `pull` và `up -d` lại tại `/root/english-learning-app` — không cần thao tác tay trên server nữa.

#### Webhook tự động deploy

Server đã có sẵn `webhook` (adnanh/webhook) chạy như systemd service, cấu hình tại `/opt/webhook/hooks.json`, nghe ở port `9001` (Cloudflare Tunnel route `deploy.web-rtc.cloud/hooks/*` đã trỏ sẵn, dùng chung cho các app khác). Đã thêm hook mới `deploy-english-app`:

- Script: `/opt/webhook/deploy-english-app.sh` — chạy `cd /root/english-learning-app && docker compose pull && docker compose up -d && docker image prune -f`
- Trigger qua header `Authorization: Bearer <token>`, token lưu trong GitHub Secret `DEPLOY_WEBHOOK_TOKEN`
- URL gọi từ GitHub Actions: `https://deploy.web-rtc.cloud/hooks/deploy-english-app` (GitHub Secret `DEPLOY_WEBHOOK_URL`)

**Lưu ý bảo mật:** trong lúc setup, token Docker Hub và các token Bearer của `hooks.json` từng bị dán vào chat (ảnh chụp màn hình, nội dung file). Nên thu hồi/tạo mới các token này sau khi mọi thứ đã chạy ổn định, để tránh rủi ro vì các token đó đã nằm trong lịch sử chat.

**Bài học khi setup thật:** `docker compose restart` KHÔNG nạp lại biến môi trường mới trong `.env.production` (chỉ khởi động lại đúng container cũ với env cũ) — phải dùng `docker compose up -d` để container được tạo lại với env mới. Gặp đúng lỗi này khi đổi `SEED_USERS` mà đăng nhập vẫn báo sai.

#### Sự cố 14/12/2026: container khởi động lại liên tục vì thiếu `crontab`

Image `latest` trên TV box không có `crontab` (và nhiều khả năng thiếu cả `curl` cùng `libssl`, vì Prisma báo không tìm thấy OpenSSL), dù metadata trên Docker Hub vẫn có bước `apt-get install curl cron`. Entrypoint dùng `set -e` nên thoát ngay ở bước cài cron, Next.js không bao giờ được start, và `restart: unless-stopped` tạo vòng lặp khởi động lại. Cách khắc phục tạm: comment `TELEGRAM_BOT_TOKEN` trong `.env.production` rồi `docker compose up -d` (không dùng `restart`).

Cách sửa trong code: bỏ cron và curl, thay bằng `scripts/notify-scheduler.mjs` chạy bằng Node (xem [todos.md](todos.md)). Bài học: **bước tuỳ chọn trong entrypoint không được làm dừng container**, và image chạy không nên phụ thuộc công cụ hệ thống khi Node làm được việc đó.

Nguyên nhân gốc chưa xác định. Lệnh chẩn đoán chỉ đọc, chạy trên TV box:

```bash
docker run --rm --entrypoint sh anptit2003/english-learning-app:latest -c 'ls -l /usr/bin/crontab /usr/sbin/cron /usr/bin/curl; dpkg -s cron 2>&1 | head -2; ls /usr/lib/aarch64-linux-gnu | grep -i libssl'
docker info | grep -i -E "storage driver|backing filesystem|docker root dir"
df -h /var/lib/docker
```

Nếu thiếu toàn bộ file của bước apt thì nghi storage driver hoặc ổ đầy trên TV box: thử `docker image rm` image này rồi `docker compose pull` lại.

#### Giảm dung lượng image và lượng ghi xuống eMMC (12/2026)

Sau khi TV box hỏng, nghi do eMMC bị mòn, đã đo lại: image `arm64` nặng 383 MB ở dạng nén, khoảng một lần deploy mỗi ngày, và Dockerfile cũ copy cả thư mục build trong một layer duy nhất. Chỉ sửa một dòng code thì server cũng phải tải và giải nén lại gần như toàn bộ image, ước tính 1 đến 1,5 GB ghi xuống eMMC mỗi lần deploy. Đây nhiều khả năng là nguồn ghi lớn nhất trên server, lớn hơn rất nhiều so với cron hay log của app.

Các thay đổi:

- [Dockerfile](../Dockerfile): stage `runner` copy `node_modules` trong một layer riêng đặt trước, rồi mới tới các layer code nhỏ. Layer `node_modules` đổi khi `package-lock.json` hoặc `package.json` đổi, và còn đổi trong hai trường hợp nữa: cache build trên GitHub Actions bị xoá (cache không dùng khoảng 7 ngày sẽ bị xoá, khi đó `npm ci` chạy lại và tạo layer có digest mới dù nội dung giống hệt), hoặc image gốc `node:22-bookworm-slim` được cập nhật. Khi đó server tải lại toàn bộ image một lần, là chuyện bình thường.
- [.github/workflows/main.yml](../.github/workflows/main.yml): bật cache build `type=gha`. Không có cache thì mỗi lần build `npm ci` lại tạo ra layer có digest mới, server vẫn phải tải lại dù nội dung không đổi. Thêm `paths-ignore` cho `docs/**`, `**/*.md`, `deploy/**` để commit chỉ sửa tài liệu không build và không deploy, kèm `workflow_dispatch` để deploy tay khi cần. Job chỉ chạy trên nhánh `main` (`if: github.ref == 'refs/heads/main'`), vì Run workflow cho chọn nhánh bất kỳ mà job lại gắn tag `latest` và gọi deploy.
- `node_modules` trong image chỉ còn dependency chạy (`npm ci --omit=dev`). `prisma`, `tsx`, `dotenv`, `@serwist/turbopack` được chuyển sang `dependencies` vì container cần chúng lúc chạy: migrate deploy, seed, `prisma7.config.ts` và `next.config.ts`. Mức giảm ở phần này nhỏ, chỉ khoảng 10%, vì phần nặng nhất là `next`, `@next/swc` và `@prisma`, đều cần lúc chạy.
- Bỏ `.next/cache` (khoảng 50 MB) khỏi image, xoá ngay trong bước build để không lọt vào layer nào.
- Stage `runner` chỉ copy những file cần lúc chạy thay vì cả repo. **Khi code chạy trong container cần thêm file mới** (ví dụ `scripts/notify-scheduler.mjs` import thêm một file trong `src/lib`), phải thêm file đó vào danh sách `COPY` của stage `runner`.

Đã kiểm chứng trên máy dev (Windows) bằng cách dựng đúng bộ file của stage `runner` với `npm ci --omit=dev`: `prisma migrate deploy`, `prisma db seed`, `next start` (health, `/serwist/sw.js`, `/login`, manifest, icon đều trả 200) và `scripts/notify-scheduler.mjs` đều chạy được. **Chưa build image Docker thật** vì máy dev không chạy được Docker. Sau lần deploy đầu tiên, cần xem lại kích thước image trên Docker Hub, và ở lần deploy thứ hai (chỉ sửa code) kiểm tra `docker compose pull` báo `Already exists` cho layer `node_modules`. Lần deploy đầu tiên sau thay đổi này vẫn tải toàn bộ image một lần.
