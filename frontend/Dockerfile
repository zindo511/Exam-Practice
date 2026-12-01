# Image giao diện, chạy Vite dev server. Build từ thư mục frontend/:
#   docker build -t exam-practice-frontend frontend
# Dùng để phát triển trong Docker; bản production (build ra file tĩnh) làm sau.

# Khớp "engines": { "node": ">=24" } trong package.json.
FROM node:24-alpine
WORKDIR /app

# 1. Thư viện: chép package.json và package-lock.json trước rồi cài. Lớp này chỉ chạy lại khi thư viện đổi.
#    npm ci cài đúng phiên bản trong package-lock.json.
COPY package.json package-lock.json ./
RUN npm ci

# 2. Code: đổi thường xuyên nên chép sau (.dockerignore đã loại node_modules, dist, .env).
COPY . .

EXPOSE 5173
# --host 0.0.0.0: dev server mặc định chỉ nghe localhost của container, nên từ máy ngoài không vào được.
# Đặt API_PROXY_TARGET khi chạy để /api tới được backend (xem vite.config.ts).
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
