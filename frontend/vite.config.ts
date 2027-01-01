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
        build: {
            rolldownOptions: {
                output: {
                    // React và KaTeX gom thành chunk cố định, tách khỏi code app: deploy chỉ đổi code app thì hash hai
                    // chunk này giữ nguyên và trình duyệt dùng lại bản đã cache (nginx cache /assets/ 1 năm). KaTeX
                    // riêng nên trang không có công thức không phải tải.
                    // antd cố ý không gom: một chunk antd chung sẽ chứa cả component chỉ trang giáo viên dùng, và học
                    // sinh làm bài phải tải thêm (đo lúc tách: ~516 kB gzip so với ~469 kB khi để Vite tự chia antd
                    // theo trang dùng nó).
                    codeSplitting: {
                        groups: [
                            {
                                name: 'react',
                                test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
                            },
                            { name: 'katex', test: /node_modules[\\/]katex[\\/]/ },
                        ],
                    },
                },
            },
        },
        // Test token và tương phản đọc nội dung file CSS (`?raw`); mặc định Vitest bỏ qua CSS và trả về chuỗi rỗng.
        test: {
            css: { include: [/\.css\?raw/] },
            // Dựng cả trang với Ant Design trong jsdom có thể mất vài giây khi nhiều test chạy cùng lúc.
            testTimeout: 15_000,
        },
    };
});
