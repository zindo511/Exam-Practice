# Image giao diện (React + Vite), phục vụ bằng nginx. Build từ thư mục frontend/:
#   docker build -t exam-practice-frontend frontend
#
# Thứ tự COPY theo mức độ hay thay đổi, để tận dụng cache từng lớp (layer cache):
#   1. package.json + package-lock.json → npm ci. Chỉ chạy lại khi thư viện đổi.
#   2. Code còn lại                    → build. Chạy lại khi code đổi, nhưng không phải cài lại thư viện.

# ---------- Giai đoạn 1: build ----------
FROM node:24-alpine AS build
WORKDIR /app

# 1. Thư viện: chỉ phụ thuộc vào hai file này. npm ci cài đúng phiên bản trong package-lock.json.
COPY package.json package-lock.json ./
RUN npm ci

# 2. Code: chép phần còn lại của context (.dockerignore đã loại node_modules, dist, .env…).
COPY . .
RUN npm run build

# ---------- Giai đoạn 2: phục vụ ----------
FROM nginx:1.29-alpine

# File tĩnh đã build.
COPY --from=build /app/dist /usr/share/nginx/html

# Cấu hình nginx dạng template: lúc container khởi động, image nginx thay ${BACKEND_URL} bằng giá trị
# biến môi trường rồi ghi ra /etc/nginx/conf.d/default.conf.
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
# Địa chỉ backend nhìn từ container nginx; trong docker compose là tên service của backend.
ENV BACKEND_URL=http://backend:8080

EXPOSE 80
