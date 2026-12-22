package vn.exampractice.notification.internal;

import org.springframework.data.jpa.repository.JpaRepository;

/** Truy vấn và lưu {@link NotificationPreference}. */
interface NotificationPreferenceRepository extends JpaRepository<NotificationPreference, Long> {
}
