package vn.exampractice.identity.internal;

import java.time.Instant;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm tra HTTP layer của hai endpoint liên kết email dưới {@code /api/users/me/email/**}:
 * bắt buộc JWT, mọi vai trò đều gọi được, validation và ánh xạ mã lỗi {@code ProblemDetail}.
 */
@WebMvcTest(controllers = UserController.class,
        properties = "app.jwt.secret=khoa-bi-mat-chi-dung-cho-test-dai-hon-32-byte-0123456789")
@Import({SecurityConfig.class, JwtService.class, GlobalExceptionHandler.class,
        ProblemDetailAuthenticationEntryPoint.class, ProblemDetailAccessDeniedHandler.class})
class UserEmailControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private EmailLinkService emailLinkService;

    @MockitoBean
    private RefreshCookie refreshCookie;

    @Test
    void endpoints_require_authentication() throws Exception {
        mockMvc.perform(post("/api/users/me/email/request-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "an@example.com", "currentPassword", "mat-khau"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));

        mockMvc.perform(post("/api/users/me/email/confirm")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "an@example.com", "code", "123456"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));

        verifyNoInteractions(emailLinkService);
    }

    @ParameterizedTest
    @EnumSource(Role.class)
    void all_roles_can_request_and_confirm_email_link(Role role) throws Exception {
        String auth = bearer(11L, role);
        UserResponse updated = new UserResponse(
                11L, "user11", "Người dùng", "user11@example.com", role, AccountStatus.ACTIVE,
                Instant.parse("2026-12-10T08:00:00Z"));
        when(emailLinkService.confirm(11L, "user11@example.com", "654321")).thenReturn(updated);

        mockMvc.perform(post("/api/users/me/email/request-code")
                        .header(HttpHeaders.AUTHORIZATION, auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "  user11@example.com ", "currentPassword", "mat-khau"))))
                .andExpect(status().isNoContent());
        verify(emailLinkService).requestCode(11L, "user11@example.com", "mat-khau");

        mockMvc.perform(post("/api/users/me/email/confirm")
                        .header(HttpHeaders.AUTHORIZATION, auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "user11@example.com", "code", "654321"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("user11@example.com"));
    }

    @Test
    void invalid_request_bodies_return_400_validation_failed() throws Exception {
        String auth = bearer(7L, Role.STUDENT);

        mockMvc.perform(post("/api/users/me/email/request-code")
                        .header(HttpHeaders.AUTHORIZATION, auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "khong-phai-email", "currentPassword", ""))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.errors[*].field", hasItem("email")))
                .andExpect(jsonPath("$.errors[*].field", hasItem("currentPassword")));

        mockMvc.perform(post("/api/users/me/email/confirm")
                        .header(HttpHeaders.AUTHORIZATION, auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "an@example.com", "code", "12ab"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.errors[*].field", hasItem("code")));

        verifyNoInteractions(emailLinkService);
    }

    @Test
    void business_errors_return_expected_problem_detail_status() throws Exception {
        String auth = bearer(7L, Role.STUDENT);
        doThrow(new BusinessException(IdentityErrorCode.EMAIL_TAKEN))
                .when(emailLinkService).requestCode(7L, "trung@example.com", "mat-khau");
        when(emailLinkService.confirm(7L, "an@example.com", "000000"))
                .thenThrow(new BusinessException(IdentityErrorCode.OTP_ATTEMPTS_EXCEEDED));

        mockMvc.perform(post("/api/users/me/email/request-code")
                        .header(HttpHeaders.AUTHORIZATION, auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "trung@example.com", "currentPassword", "mat-khau"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));

        mockMvc.perform(post("/api/users/me/email/confirm")
                        .header(HttpHeaders.AUTHORIZATION, auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "an@example.com", "code", "000000"))))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("OTP_ATTEMPTS_EXCEEDED"));
    }

    private String bearer(Long userId, Role role) {
        return "Bearer " + jwtService.issue(userId, role);
    }

    private String json(Object body) throws Exception {
        return objectMapper.writeValueAsString(body);
    }
}
