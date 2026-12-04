facebook-lead-demo/
│
├── app/
│   ├── api/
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
├── components/
├── lib/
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