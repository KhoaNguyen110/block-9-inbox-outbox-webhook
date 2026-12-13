# Thông tin gói nộp

## Bổ sung bài webhook

Phần mới nằm ở `webhook/`, `scripts/webhook/`, `tests/webhook/`, `docker-compose.webhook.yml`, `.env.example`, `docs/WEBHOOK-SPEC.md`, `docs/WEBHOOK-DEMO.md` và `evidence/webhook/`. Có đủ bốn process dừng riêng, hai DB logic độc lập, fixture J42/J43, HMAC, sáu route theo đề, dashboard local và bằng chứng H0–F10.

Ngày 19/11/2026 đã kiểm tra trên workspace Windows với Node 22.16.0: bài cũ 21/21 test và 11/11 ca đạt; webhook 5 unit test, 8 contract test, 11/11 ca đạt. Không tuyên bố đã thử gói webhook giải nén ở thư mục sạch. Chi tiết và giới hạn kiểm tra giao diện trong `docs/WEBHOOK-DEMO.md`.

Không đóng gói `.runtime/`, secret thật, `.env`, `node_modules/` hay volume DB. Chạy `npm run checksums` sau khi tạo lại evidence để cập nhật SHA256. Các lệnh `git archive HEAD` dưới đây chỉ lấy nội dung đã commit: cần đưa phần bổ sung vào commit trước nếu chọn cách đóng gói đó. Agent chưa commit hay push thay người dùng.

Bản sửa cấu hình Swagger có thêm ca kiểm tra initializer và hai URL OpenAPI. Lượt hồi quy 22 test/11 ca chạy trên stack Docker độc lập để giữ dữ liệu người dùng ở stack đang mở; kết quả và phép so snapshot trước/sau ở `evidence/swagger-fix/RESULT.json`.

## Thông tin gói RabbitMQ trước đó

- **Đề:** Block 8 · Message broker và xử lý bất đồng bộ · bài thực hành "tóm tắt video qua queue"
- **Tên gói:** `7-Block8-23127045-23127102-23127159-23127183-23127393.zip`
- **Nhóm 07:** 23127045 · 23127102 · 23127159 · 23127183 · 23127393
- **Repository:** https://github.com/DuyPham111/block8-video-summary (nhánh `main`).
- **Nội dung:** mã nguồn, dữ liệu (`data/`), README.md (hướng dẫn triển khai), REPORT.md, REPORT.html, AUDIT.md, tài liệu (`docs/`), bằng chứng (`evidence/`).
- **Không kèm:** `node_modules`, `.git`, dữ liệu lúc chạy (nằm trong volume Docker), các file `evidence/**/run-*.json` (lịch sử từng lần chạy). Cài lại thư viện bằng `npm ci`; dữ liệu tự tạo khi `npm run up`.
- **Evidence** trong `evidence/` là output của lượt chạy thật `npm run evidence:all`; thời điểm gần nhất ghi trong `evidence/SUMMARY.md`. `REPORT.html` và `docs/slides.html` đọc số liệu từ các file này. Lần kiểm tra gói RabbitMQ giải nén sạch ngày 18/11/2026 dùng Windows 11, Node 22.16.0, Docker 29.5.2; lượt hồi quy workspace ngày 19/11/2026 dùng Docker 29.9.2.
- **Đã thử gói trên thư mục sạch:** giải nén ZIP ra thư mục mới, `npm ci`, `npm run up` từ volume trống, `npm run evidence:all`: 11/11 tình huống đạt, 21/21 test đạt.
- **`CHECKSUMS.sha256`** liệt kê SHA-256 của mọi file trong gói (trừ chính nó). Kiểm tra bằng `sha256sum -c CHECKSUMS.sha256` (Git Bash, Linux, macOS).
- **Tạo gói** từ repository (chỉ gồm file được git theo dõi):

  ```bash
  git archive --format=zip --prefix=7-Block8-23127045-23127102-23127159-23127183-23127393/ -o ../7-Block8-23127045-23127102-23127159-23127183-23127393.zip HEAD
  ```

## Đọc gói theo thứ tự

1. [README.md](README.md): triển khai và chạy thử.
2. [REPORT.html](REPORT.html): báo cáo dạng slide (mở bằng trình duyệt, offline). Slide 1–18 là bộ slide thuyết trình, tiếp theo là phần bổ sung giải thích kết quả, đối chiếu yêu cầu nộp, 20 lựa chọn của nhóm, bảng tóm tắt và giới hạn. Bấm **📖 Đọc tài liệu** (phím D) để xem mọi slide kèm giải thích; phím N hiện giải thích khi đang trình chiếu.
3. [REPORT.md](REPORT.md): báo cáo chi tiết; §4 là 20 lựa chọn dạng "Nhóm chọn / Không chọn / Đánh đổi chấp nhận"; §1.1 đối chiếu từng yêu cầu nộp.
4. [AUDIT.md](AUDIT.md): đối chiếu từng yêu cầu của đề với nơi hiện thực và bằng chứng.
5. [evidence/SUMMARY.md](evidence/SUMMARY.md), [evidence/test-output.txt](evidence/test-output.txt): số liệu đo được.
6. [data/README.md](data/README.md): dữ liệu mẫu.
7. [docs/](docs/): đặc tả OpenAPI, SPEC, bảng cấu hình, nguyên lý, slide thuyết trình, kịch bản và hướng dẫn demo.

## Kiểm tra nhanh sau khi giải nén

```bash
npm ci
```

```bash
npm run test:unit
```

```bash
npm run up
```

```bash
npm run evidence:all
```

`npm run test:unit` không cần Docker và phải ra `pass 17` (có thêm ca hồi quy Swagger). Sau `npm run up` mở http://127.0.0.1:3000/docs (Swagger UI) và http://127.0.0.1:3000/health. `npm run evidence:all` phải kết thúc với 11 dòng ✔.
