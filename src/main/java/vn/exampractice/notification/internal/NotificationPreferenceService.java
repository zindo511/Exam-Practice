package vn.exampractice.notification.internal;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Đọc và đổi lựa chọn nhận email (ADR-0038). Không ảnh hưởng email mã OTP. */
@Service
class NotificationPreferenceService {

    private final NotificationPreferenceRepository repository;

    NotificationPreferenceService(NotificationPreferenceRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    boolean isEmailEnabled(Long userId) {
        return repository.findById(userId).map(NotificationPreference::isEmailEnabled).orElse(true);
    }

    @Transactional
    void setEmailEnabled(Long userId, boolean enabled) {
        repository.save(new NotificationPreference(userId, enabled));
    }
}
