# Miao AI 💕

Ứng dụng web mobile-first PWA **Miao AI** — chatbot bạn trai AI văn phong ngôn tình Hàn – Trung, tối ưu cho 1 người dùng cá nhân và vận hành chi phí 0 đồng.

## 1. Cài đặt local

```bash
npm install
cp .env.example .env.local
```

Điền đầy đủ các biến môi trường trong `.env.local` theo các bước bên dưới, sau đó chạy:

```bash
npm run dev
```

## 2. Tạo VAPID Keys cho Web Push

```bash
npx web-push generate-vapid-keys
```

Sao chép kết quả vào `.env.local` (và Vercel):
- **Public Key** → `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- **Private Key** → `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` → `mailto:email-cua-ban@example.com`

## 3. Khởi tạo Supabase

1. Tạo một project mới trên [Supabase](https://supabase.com).
2. Vào **SQL Editor** → tạo query mới → dán toàn bộ nội dung file [`supabase/schema.sql`](./supabase/schema.sql) và bấm **Run** (file đã bao gồm lệnh `GRANT` cho `service_role`, cần thiết trên các project Supabase mới để tránh lỗi `permission denied ... (code=42501)`). *(Nếu đã chạy schema phiên bản cũ trước đây, hãy chạy thêm [`supabase/migrations/002_opening_greeting.sql`](./supabase/migrations/002_opening_greeting.sql).)*
3. Vào **Settings › API**:
   - Sao chép **Project URL** → `SUPABASE_URL`
   - Sao chép **service_role key** (secret) → `SUPABASE_SERVICE_ROLE_KEY` *(tuyệt đối không để lộ ra phía client)*.

## 4. Cấu hình AI & bảo mật

- `APP_ACCESS_CODE`: mã truy cập bí mật để mở khóa màn hình khóa.
- `AI_BASE_URL`: URL OpenAI-compatible của `shopai.key` (kết thúc bằng `/v1`).
- `AI_API_KEY`: API key tương ứng.
- `AI_MODEL`: mặc định `deepseek-chat` (hoặc model bạn muốn dùng).
- `AI_MEMORY_MODEL`: (tùy chọn) model nhẹ dùng để trích xuất ký ức và tóm tắt; bỏ trống sẽ dùng `AI_MODEL`.
- `CRON_SECRET`: chuỗi ngẫu nhiên dài (ví dụ chạy `openssl rand -hex 32`).

## 5. Deploy lên Vercel

1. Đẩy mã nguồn lên GitHub và import vào [Vercel](https://vercel.com).
2. Vào **Settings › Environment Variables**, thêm toàn bộ biến trong `.env.example`.
3. Bấm **Deploy** (lưu ý: nếu đổi biến `NEXT_PUBLIC_*`, hãy **Redeploy** để client nhận giá trị mới).

## 6. Cài cron-job.org cho tin nhắn chủ động

1. Đăng ký tài khoản miễn phí tại [cron-job.org](https://cron-job.org).
2. Tạo Cronjob mới:
   - **URL:** `https://<ten-app-cua-ban>.vercel.app/api/cron/heartbeat`
   - **Method:** `GET`
   - **Schedule:** Mỗi 15 phút (`*/15 * * * *`)
   - **Timezone:** Không quan trọng (server tự tính theo `Asia/Ho_Chi_Minh`, UTC+7).
   - **Advanced › Headers:** thêm `Authorization` với giá trị `Bearer <CRON_SECRET>`.
3. Lưu ý: `cron-job.org` có timeout khoảng 30 giây.

Kiểm tra nhanh bằng `curl`:

```bash
curl -H "Authorization: Bearer <CRON_SECRET>" \
  https://<ten-app-cua-ban>.vercel.app/api/cron/heartbeat
```

## 7. Cài lên điện thoại để nhận thông báo

- **iPhone (iOS 16.4+):** Mở web bằng **Safari** → nhấn nút **Chia sẻ** → chọn **Thêm vào Màn hình chính** → mở ứng dụng từ Màn hình chính → vào **Cài đặt** để bật thông báo.
- **Android Chrome:** Mở web → nhấn lời nhắc cài đặt hoặc menu `⋮` → **Cài đặt ứng dụng** → bật thông báo trong **Cài đặt**.

## 8. Quy tắc hoạt động

- **Ngày chat mới:** Bắt đầu lúc **05:00 sáng** giờ Việt Nam (`Asia/Ho_Chi_Minh`). Tin nhắn từ 00:00–04:59 thuộc ngày hôm trước.
- **Lời chào mở đầu:** Miao luôn chủ động chào trước khi đoạn chat trong ngày còn trống (khi em mở app, hoặc khi cron chạy sau 05:00 sáng).
- **Khung giờ nghỉ (Quiet Hours):** Từ **00:00 đến 06:59** giờ VN, Miao không tự gửi tin nhắn chủ động (nhưng nếu em nhắn, Miao vẫn trả lời 24/7).
- **Nhắn tin chủ động:** Từ 07:00 đến 23:59, nếu em im lặng **≥ 4 tiếng**, Miao sẽ tự nhắn dựa trên khung giờ, ký ức và lịch sử gần nhất.
- **Ký ức (Memories):** Chế độ append-only được khóa ở tầng database bằng trigger — chỉ thêm mới, không xóa hoặc sửa.
