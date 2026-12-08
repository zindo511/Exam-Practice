package vn.exampractice.identity.internal;

import java.time.Instant;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/**
 * Truy vấn và lưu {@link RefreshToken}. Tham số {@code tokenHash} là SHA-256 của token, không phải token gốc.
 */
interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {

    Optional<RefreshToken> findByTokenHash(String tokenHash);

    /**
     * Thu hồi mọi token còn hiệu lực của một người, khi phát hiện token đã thu hồi bị dùng lại.
     *
     * <p>Câu UPDATE chạy thẳng trên database, bỏ qua các entity đã nạp. Xóa persistence context sau khi chạy để
     * lần đọc sau trong cùng transaction không lấy lại token cũ còn "chưa thu hồi".
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update RefreshToken t set t.revokedAt = :now where t.userId = :userId and t.revokedAt is null")
    int revokeAllOfUser(Long userId, Instant now);

    /** Dọn token đã hết hạn của một người, chạy mỗi khi cấp token mới cho người đó. */
    @Modifying
    @Query("delete from RefreshToken t where t.userId = :userId and t.expiresAt <= :now")
    int deleteExpiredOfUser(Long userId, Instant now);
}
