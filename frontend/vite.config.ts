/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
    // Tham số thứ ba '' để đọc cả biến môi trường không có tiền tố VITE_. Biến này chỉ dùng cho dev server,
    // không được đưa vào code chạy trên trình duyệt.
    const env = loadEnv(mode, '.', '');
    return {
        plugins: [react()],
        server: {
            port: 5173,
            strictPort: true,
            // Lúc phát triển, /api được chuyển sang backend nên trình duyệt thấy chung một địa chỉ, không cần CORS.
            // Chạy trong Docker thì localhost là chính container giao diện, nên đặt API_PROXY_TARGET thành địa chỉ
            // của container backend (ví dụ http://backend:8080).
            proxy: {
                '/api': env.API_PROXY_TARGET || 'http://localhost:8080',
            },
        },
        // Test token đọc nội dung global.css (`?raw`); mặc định Vitest bỏ qua CSS và trả về chuỗi rỗng.
        test: {
            css: { include: [/global\.css/] },
        },
    };
});
