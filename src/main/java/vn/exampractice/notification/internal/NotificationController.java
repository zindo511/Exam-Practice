package vn.exampractice.notification.internal;

import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import vn.exampractice.shared.security.AuthenticatedUser;
import vn.exampractice.shared.web.PageResponse;

/** Thông báo của người đang đăng nhập, mọi vai trò (ADR-0038). */
@RestController
@RequestMapping("/api/notifications")
class NotificationController {

    private final NotificationService service;
    private final NotificationStreams streams;
    private final NotificationPreferenceService preferenceService;

    NotificationController(NotificationService service, NotificationStreams streams,
                           NotificationPreferenceService preferenceService) {
        this.service = service;
        this.streams = streams;
        this.preferenceService = preferenceService;
    }

    @GetMapping
    PageResponse<NotificationResponse> list(@AuthenticationPrincipal AuthenticatedUser user, Pageable pageable) {
        return service.list(user.id(), pageable);
    }

    @GetMapping("/unread-count")
    UnreadCountResponse unreadCount(@AuthenticationPrincipal AuthenticatedUser user) {
        return service.unreadCount(user.id());
    }

    /** Stream SSE báo khi có thông báo mới, không kèm nội dung. */
    @GetMapping(path = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    SseEmitter stream(@AuthenticationPrincipal AuthenticatedUser user) {
        return streams.open(user.id());
    }

    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void markRead(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        service.markRead(user.id(), id);
    }

    @PostMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void markAllRead(@AuthenticationPrincipal AuthenticatedUser user) {
        service.markAllRead(user.id());
    }

    @GetMapping("/preferences")
    PreferenceResponse preferences(@AuthenticationPrincipal AuthenticatedUser user) {
        return new PreferenceResponse(preferenceService.isEmailEnabled(user.id()));
    }

    @PutMapping("/preferences")
    PreferenceResponse updatePreferences(@AuthenticationPrincipal AuthenticatedUser user,
                                         @Valid @RequestBody PreferenceRequest request) {
        preferenceService.setEmailEnabled(user.id(), request.emailEnabled());
        return new PreferenceResponse(request.emailEnabled());
    }
}
