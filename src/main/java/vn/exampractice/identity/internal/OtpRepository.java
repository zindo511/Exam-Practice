package vn.exampractice.identity.internal;

import java.time.Instant;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/**
 * Truy vấn và lưu {@link OtpCode} trong bảng {@code identity_otp}.
 */
interface OtpRepository extends JpaRepository<OtpCode, Long> {

    /** Mã gần nhất (bất kể đã dùng hay chưa), để kiểm tra thời gian chờ gửi lại (cooldown). */
    Optional<OtpCode> findTopByUserIdAndPurposeOrderByCreatedAtDesc(Long userId, OtpPurpose purpose);

    /** Mã gần nhất còn hiệu lực (chưa dùng), để đối chiếu khi người dùng nhập mã. */
    Optional<OtpCode> findTopByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(Long userId, OtpPurpose purpose);

    /** Đếm số lần yêu cầu gửi mã trong cửa sổ thời gian (ví dụ 1 giờ gần nhất). */
    long countByUserIdAndPurposeAndCreatedAtAfter(Long userId, OtpPurpose purpose, Instant since);

    /**
     * Vô hiệu hóa mọi mã chưa dùng của một người cho cùng mục đích (khi cấp mã mới hoặc hủy thao tác).
     *
     * <p>Xóa persistence context sau khi chạy để truy vấn tiếp theo trong cùng transaction không đọc dữ liệu cũ.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update OtpCode o set o.usedAt = :now where o.userId = :userId and o.purpose = :purpose and o.usedAt is null")
    int invalidateActive(Long userId, OtpPurpose purpose, Instant now);

    /** Dọn bản ghi OTP cũ quá hạn lưu trữ của một người. */
    @Modifying
    @Query("delete from OtpCode o where o.userId = :userId and o.createdAt < :cutoff")
    int deleteOlderThan(Long userId, Instant cutoff);
}
