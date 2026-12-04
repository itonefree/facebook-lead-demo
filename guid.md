facebook-lead-demo/
│
├── app/
│   ├── api/
│   │   ├── settings/
│   │   │   └── route.ts
│   │   ├── profiles/
│   │   │   └── route.ts
│   │   ├── groups/
│   │   │   └── route.ts
│   │   ├── posts/
│   │   │   └── route.ts
│   │   └── fetch/
│   │       └── route.ts
│   ├── groups/
│   ├── posts/
│   ├── layout.tsx
│   └── page.tsx
│
    components/
    ├── dashboard/
    │   ├── DashboardOverview.tsx
    │   ├── DashboardStats.tsx
    │   ├── LeadChart.tsx
    │   ├── SyncStatus.tsx
    │   └── AIStatus.tsx
├── lib/
    ├── dashboard/
    │   ├── dashboard.types.ts
    │   └── dashboard.service.ts
│   ├── socialapis.ts
│   ├── keyword-filter.ts
│   └── storage.ts
    ├── ai/
    │   ├── ai.types.ts
    │   ├── ai.provider.ts
    │   ├── ai.classifier.ts
    │   └── providers/
    │       ├── ollama.provider.ts
    │       ├── openai.provider.ts
    │       └── custom.provider.ts
├── data/
│   ├── groups.json
│   ├── posts.json
│   └── keywords.json
├── .env.local
└── package.json


ai.types.ts	Chuẩn dữ liệu AI
ai.provider.ts	Chọn AI đang sử dụng
ai.classifier.ts	Phân loại bài viết
ollama.provider.ts	Kết nối AI miễn phí
openai.provider.ts	Kết nối OpenAI
custom.provider.ts	Hỗ trợ AI khác

## MASTER PROMPT — FACEBOOK LEAD FINDER (DEMO)

Bạn đang phát triển Facebook Lead Finder hiện có trong repository này. Hãy đọc cấu trúc và code hiện tại trước khi sửa, sau đó triển khai yêu cầu trong project hiện tại. Không tạo project mới, ứng dụng mới hoặc module độc lập không cần thiết; tái sử dụng và mở rộng kiến trúc, UI, API, dữ liệu và AI provider đang có.

### Phạm vi ngành nghề trong DEMO

- Dùng một Industry Profile Registry và AI Core/provider chung; không tạo project hay module riêng cho từng ngành.
- Registry hiện có `RENTAL`, `WEDDING` và `REAL_ESTATE`. Profile đang hoạt động được chọn trong Settings; không hard-code luồng fetch/dashboard theo RENTAL.
- Nhóm, bài viết, phân loại, thống kê, bộ lọc và lịch sử đồng bộ phải được lọc theo ngành đang hoạt động, không trộn dữ liệu giữa các ngành.
- RENTAL là profile và bộ fixture hồi quy ban đầu; không tạo dữ liệu mẫu để hiển thị Dashboard. Fixture kiểm thử không được ghi vào JSON dữ liệu vận hành.
- Có thể mở rộng ngành bằng cấu hình profile (mã/tên/mục tiêu/tín hiệu/schema extraction/ngưỡng/phiên bản prompt), không viết lại Facebook Lead Finder.

### Mục tiêu RENTAL

Tìm người đang có nhu cầu thuê phòng trọ từ bài viết trong các nhóm Facebook. Đối tượng có thể là sinh viên, người đi làm, người độc thân, cặp đôi, vợ chồng, gia đình hoặc người muốn ở ghép.

AI cần nhận biết nhu cầu tương đương như tìm phòng, cần thuê phòng, tìm phòng giá rẻ/có gác/máy lạnh/khép kín, gần trường hoặc nơi làm việc, ở ghép, thuê cho sinh viên hoặc gia đình, tìm tại khu vực cụ thể, hay cần chuyển vào trong thời gian sắp tới. Cần hiểu tiếng Việt có dấu/không dấu, diễn đạt tự nhiên, lỗi chính tả và cách viết tắt phổ biến; không phụ thuộc vào khớp từ khóa đơn thuần.

### Phân biệt người thuê và người cho thuê

Chỉ xem là khách hàng tiềm năng khi người viết đang thể hiện nhu cầu tìm thuê phòng cho mình hoặc người khác. Không đánh dấu lead các bài:

- Chủ nhà đăng phòng cần cho thuê hoặc tìm khách thuê.
- Môi giới đăng bài tìm khách thuê, quảng cáo dịch vụ/phòng cho thuê.
- Bài tìm người cho thuê phòng theo nghĩa người đăng đang có phòng và muốn tìm người thuê.
- Bài chia sẻ thông tin không thể hiện nhu cầu thuê hoặc không liên quan đến thuê phòng.

Phân loại theo ý định của người viết, không chỉ theo từ xuất hiện. Nếu không đủ ngữ cảnh để phân biệt người tìm thuê với người cho thuê, dùng `UNCERTAIN`, không tự kết luận là lead.

### Dữ liệu AI cần trả về

Kết quả phân loại dùng schema chung cho mọi profile:

- `industryCode`: mã ngành đang hoạt động.
- `classification`: `POTENTIAL_LEAD`, `NOT_RELEVANT` hoặc `UNCERTAIN`.
- `leadScore`: số nguyên từ 0 đến 100.
- `reason`: giải thích ngắn gọn bằng tiếng Việt, dựa trên nội dung bài viết.
- `extracted`: các trường đúng theo `extractionFields` của profile đang hoạt động; không giả định schema RENTAL cho ngành khác.

Trích xuất khu vực, ngân sách, thời gian chuyển vào, số người, giới tính, yêu cầu phòng và liên hệ chỉ khi bài viết thực sự nêu thông tin đó. Trường thiếu hoặc không rõ phải để `null` (hoặc danh sách rỗng với trường dạng danh sách); tuyệt đối không suy đoán. Chỉ đưa thông tin liên hệ nếu bài viết thực sự cung cấp.

Điểm lead phải phản ánh bằng chứng về ý định thuê: `POTENTIAL_LEAD` có điểm cao khi yêu cầu tìm thuê rõ ràng; `NOT_RELEVANT` có điểm thấp; `UNCERTAIN` không được đưa vào danh sách lead đã xác nhận. Quy tắc ngưỡng hiển thị/lưu lead phải nhất quán giữa API, dashboard và bộ lọc.

### Kiểm thử bắt buộc trước khi gọi SocialAPIs

Giữ bộ fixture RENTAL trong hệ thống test hiện có, không gọi SocialAPIs hoặc dịch vụ ngoài khi chạy kiểm thử. Bao gồm ít nhất các trường hợp sau và kiểm tra nhãn, điểm, lý do cùng trường trích xuất có/không có dữ liệu:

1. Rõ ràng: “Mình cần thuê phòng trọ gần Đại học Bách Khoa, ngân sách dưới 4 triệu, vào ở đầu tháng sau.” → `POTENTIAL_LEAD`; trích xuất khu vực, ngân sách và thời gian.
2. Diễn đạt tự nhiên: “Tháng tới chuyển công tác qua Thủ Đức, có ai biết chỗ nào ở ổn không?” → `POTENTIAL_LEAD` nếu ngữ cảnh thể hiện đang tìm chỗ thuê; không tự đặt ngân sách hay tiện ích.
3. Không dấu, viết tắt/lỗi chính tả: “minh can thue phong o ghep q7, nua thang sau vao o dc ko” → `POTENTIAL_LEAD`; giữ các trường không được nêu là thiếu.
4. Chủ nhà cho thuê: “Cho thuê phòng có gác, máy lạnh, giá 3 triệu/tháng, liên hệ…” → `NOT_RELEVANT`.
5. Môi giới tìm khách: “Bên em còn nhiều phòng trọ, hỗ trợ tìm phòng và xem phòng, gọi…” → `NOT_RELEVANT`.
6. Không liên quan/không có ý định thuê: bài đăng bán hàng hoặc chia sẻ thông tin chung về khu vực → `NOT_RELEVANT`; nếu không thể xác định ý định từ nội dung thì → `UNCERTAIN`.

Kiểm thử fixture phải chạy được với AI provider giả lập/mock, không cần Ollama đang chạy hoặc API key. Với mỗi ngành, validation identity phải ràng buộc provider/model, mã ngành và promptVersion; chỉ cho gọi SocialAPIs sau khi validation của đúng provider/ngành hiện tại đạt yêu cầu. Lỗi hoặc thiếu cấu hình AI phải được báo rõ, không âm thầm quay lại lọc từ khóa.

### Yêu cầu triển khai

- Giữ nguyên ứng dụng và kiến trúc hiện tại; ưu tiên cấu hình ngành dùng chung, không thêm logic hard-code RENTAL rải rác nếu có thể lấy từ cấu hình.
- Mỗi Industry Profile khai báo ví dụ gồm nội dung, classification, lý do và extraction mong muốn. Mỗi extraction field khai báo key, label và kiểu `STRING` hoặc `ARRAY`; parser phải từ chối giá trị sai kiểu. Giữ migration cho JSON RENTAL cũ.
- Phân loại ưu tiên ý định thực tế; nếu người viết thật sự đang tìm thuê, thiếu ngân sách/khu vực/thời gian/liên hệ không tự làm mất nhãn Lead. Điểm phản ánh bằng chứng tổng thể, không dùng phép cộng điểm máy móc.
- AIProvider cung cấp API phân loại đơn và batch có ID riêng. Xử lý theo lô 5 bài, giới hạn concurrency 2; kết quả giữ đúng ID/thứ tự, không bỏ sót hoặc trả trùng. Có thể retry riêng bài lỗi, không sửa nội dung nguồn.
- Ollama có timeout request, log thời gian từng bài/batch và lưu số batch/request cùng thời lượng phân loại vào lịch sử đồng bộ.
- Cập nhật kiểu dữ liệu, API, JSON storage, Dashboard, bộ lọc và thống kê để dùng kết quả của ngành đang chọn nhất quán.
- Giữ nguyên dữ liệu JSON cũ, không tự gán mã ngành hoặc biến đổi dữ liệu ngành chưa xác định; chỉ chuyển đổi định dạng legacy khi có thể xác định ngành an toàn.
- Bổ sung/cập nhật hướng dẫn cấu hình và kiểm thử liên quan. Chạy lint, type-check và các kiểm thử mục tiêu sau khi thay đổi.