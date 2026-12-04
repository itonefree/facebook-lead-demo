# Facebook Lead Finder

## Facebook Lead Finder đa ngành

Ứng dụng dùng Industry Profile Registry và một AI Core/provider chung. Các profile hiện có: `RENTAL` (tìm phòng trọ), `WEDDING` (dịch vụ cưới hỏi) và `REAL_ESTATE` (bất động sản); chọn ngành hoạt động trong **Cấu hình**. Nhóm, bài viết, phân loại, thống kê và lịch sử đồng bộ được lọc theo ngành đang chọn. Bài gốc/dữ liệu thực được lưu JSON (`data/groups.json`, `data/posts.json`, `data/settings.json`, `data/sync-runs.json`); không seed dữ liệu mẫu lên Dashboard.

### Cấu hình AI và SocialAPIs

1. Sao chép `.env.example` thành `.env.local` và cấu hình `SOCIALAPIS_API_KEY`.
2. Mặc định dùng Ollama. Khởi động Ollama và tải model:

```bash
ollama pull qwen2.5:7b
```

3. Vào **Cấu hình** để chọn Industry Profile, sau đó vào **Leads & bài viết** chạy kiểm thử AI cho provider/ngành hiện tại. Chỉ khi kiểm thử hợp lệ, API mới gọi SocialAPIs.
4. Chạy `pnpm dev`, sau đó mở `http://localhost:3000`.

AI ưu tiên ý định tìm kiếm thực sự, không yêu cầu bài viết phải nêu đủ ngân sách/khu vực/thời gian/liên hệ. Mỗi Industry Profile khai báo ví dụ phân loại và schema extraction có kiểu `STRING`/`ARRAY`. Ollama xử lý theo batch 5 bài, tối đa 2 request đồng thời trên process, timeout 120 giây mỗi request; lỗi từng bài được retry riêng. Bài gốc vẫn được lưu nếu phân loại thất bại; lỗi và thời gian xử lý được ghi trong lịch sử đồng bộ.

Kết quả gồm `POTENTIAL_LEAD`, `NOT_RELEVANT` hoặc `UNCERTAIN`, lý do và điểm 0–100. Chỉ `POTENTIAL_LEAD` đạt ngưỡng profile (RENTAL hiện là 70) được tính vào danh sách Lead. Thiếu thông tin không tự động làm giảm điểm nếu ý định tìm kiếm đã rõ.

Có thể chọn `AI_PROVIDER=ollama`, `openai` hoặc `custom`; cấu hình mẫu cho provider nằm trong `.env.example`. Nếu thay đổi provider/model/ngành, cần chạy lại bộ kiểm thử AI trước khi đồng bộ.

### Kiểm thử AI

Kiểm thử fixture RENTAL dùng provider giả lập, không yêu cầu Ollama hoặc SocialAPIs; bao gồm 12 trường hợp đơn lẻ/batch, kiểm tra giới hạn đồng thời, retry lỗi riêng, schema và timeout Ollama:

```bash
pnpm exec tsc --noEmit false --outDir .rental-tests-build --rootDir . --module commonjs --moduleResolution node --target ES2020 --esModuleInterop --skipLibCheck --types node --jsx react-jsx tests/rental-classification.test.ts
node --test .rental-tests-build/tests/rental-classification.test.js
```

### Chạy ứng dụng

```bash
pnpm install
pnpm dev
```
