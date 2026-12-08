package vn.exampractice.identity.internal;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Admin đầu tiên, đọc từ {@code app.admin} trong application.yaml (ADR-0030). Thiếu username hoặc mật khẩu thì
 * không tạo.
 *
 * @param username tên đăng nhập của admin đầu tiên ({@code ADMIN_USERNAME})
 * @param password mật khẩu ({@code ADMIN_PASSWORD}), cùng luật như khi đăng ký: 8 đến 72 ký tự
 * @param fullName họ tên hiển thị ({@code ADMIN_FULL_NAME})
 */
@ConfigurationProperties("app.admin")
record AdminProperties(String username, String password, String fullName) {

    boolean isConfigured() {
        return username != null && !username.isBlank() && password != null && !password.isBlank();
    }
}
