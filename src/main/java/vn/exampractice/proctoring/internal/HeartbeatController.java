package vn.exampractice.proctoring.internal;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.exampractice.shared.security.AuthenticatedUser;

/** Trình duyệt học sinh gửi nhịp heartbeat định kỳ khi kỳ thi bật giám sát (ADR-0031). */
@RestController
@RequestMapping("/api/proctor/attempts/{attemptId}/heartbeat")
@PreAuthorize("hasRole('STUDENT')")
class HeartbeatController {

    private final HeartbeatService heartbeatService;

    HeartbeatController(HeartbeatService heartbeatService) {
        this.heartbeatService = heartbeatService;
    }

    /** 204 vì không cần trả dữ liệu (README 6.4). Body có thể rỗng. */
    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void beat(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long attemptId,
              @Valid @RequestBody(required = false) HeartbeatRequest request) {
        heartbeatService.beat(user.id(), attemptId, request == null ? null : request.currentQuestion());
    }
}
