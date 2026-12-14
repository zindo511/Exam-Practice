package vn.exampractice.identity.internal;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.ObjectMapper;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.error.GlobalExceptionHandler;
import vn.exampractice.shared.security.ProblemDetailAccessDeniedHandler;
import vn.exampractice.shared.security.ProblemDetailAuthenticationEntryPoint;

import static org.hamcrest.Matchers.hasItem;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm tra HTTP layer của 3 endpoint quên mật khẩu công khai dưới {@code /api/auth/**}, validation, mã lỗi
 * {@code ProblemDetail}, và đảm bảo {@code resetToken} không thể dùng thay access token để gọi API cần đăng nhập.
 */
@WebMvcTest(controllers = {PasswordResetController.class, PasswordResetControllerTest.ProtectedEndpoint.class},
        properties = "app.jwt.secret=khoa-bi-mat-chi-dung-cho-test-dai-hon-32-byte-0123456789")
@Import({SecurityConfig.class, JwtService.class, GlobalExceptionHandler.class,
        ProblemDetailAuthenticationEntryPoint.class, ProblemDetailAccessDeniedHandler.class,
        PasswordResetControllerTest.ProtectedEndpoint.class})
class PasswordResetControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private PasswordResetService passwordResetService;

    @Test
    void three_step_endpoints_are_public_and_return_expected_responses() throws Exception {
        when(passwordResetService.verifyOtp("an@example.com", "123456"))
                .thenReturn(new ResetTokenResponse("reset-token-123", 300));

        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "  an@example.com "))))
                .andExpect(status().isNoContent());
        verify(passwordResetService).requestOtp("an@example.com");

        mockMvc.perform(post("/api/auth/verify-reset-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "an@example.com", "code", "123456"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resetToken").value("reset-token-123"))
                .andExpect(jsonPath("$.expiresIn").value(300));

        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("resetToken", "reset-token-123", "newPassword", "mat-khau-moi-123"))))
                .andExpect(status().isNoContent());
        verify(passwordResetService).resetPassword("reset-token-123", "mat-khau-moi-123");
    }

    @Test
    void invalid_inputs_return_400_validation_failed() throws Exception {
        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "sai-dinh-dang"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.errors[*].field", hasItem("email")));

        mockMvc.perform(post("/api/auth/verify-reset-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "an@example.com", "code", "123"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.errors[*].field", hasItem("code")));

        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("resetToken", "", "newPassword", "ngan"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.errors[*].field", hasItem("resetToken")))
                .andExpect(jsonPath("$.errors[*].field", hasItem("newPassword")));

        verifyNoInteractions(passwordResetService);
    }

    @Test
    void business_errors_return_expected_problem_detail() throws Exception {
        doThrow(new BusinessException(IdentityErrorCode.OTP_COOLDOWN))
                .when(passwordResetService).requestOtp("an@example.com");
        doThrow(new BusinessException(IdentityErrorCode.RESET_TOKEN_INVALID))
                .when(passwordResetService).resetPassword("het-han", "mat-khau-moi-123");

        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "an@example.com"))))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("OTP_COOLDOWN"));

        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("resetToken", "het-han", "newPassword", "mat-khau-moi-123"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("RESET_TOKEN_INVALID"));
    }

    /** Đảm bảo token đặt lại mật khẩu thật do JwtService cấp bị chặn 401 khi dùng gọi API cần đăng nhập. */
    @Test
    void reset_token_cannot_authenticate_protected_endpoints() throws Exception {
        String resetToken = jwtService.issuePasswordResetToken(42L, "$2a$10$hash-cu");

        mockMvc.perform(get("/api/users/protected-check")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + resetToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }

    private String json(Object body) throws Exception {
        return objectMapper.writeValueAsString(body);
    }

    @RestController
    static class ProtectedEndpoint {

        @GetMapping("/api/users/protected-check")
        String check() {
            return "ok";
        }
    }
}
