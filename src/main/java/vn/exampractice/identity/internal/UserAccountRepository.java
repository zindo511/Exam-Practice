package vn.exampractice.identity.internal;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Truy vấn và lưu {@link UserAccount}.
 *
 * <p>Username trong database luôn ở dạng đã chuẩn hóa, nên tham số {@code username} phải đi qua
 * {@link UserAccount#normalizeUsername(String)} trước khi gọi, nếu không {@code "HocSinh"} sẽ không
 * tìm thấy {@code "hocsinh"}.
 *
 * <p>Lấy nhiều user theo danh sách ID (cho {@code IdentityApi}) dùng {@code findAllById} có sẵn của
 * {@link JpaRepository}: một câu {@code WHERE id IN (...)} (README 6.8).
 */
interface UserAccountRepository extends JpaRepository<UserAccount, Long> {

    /** Dùng khi đăng nhập. */
    Optional<UserAccount> findByUsername(String username);

    /** Dùng khi đăng ký, để báo username đã tồn tại trước khi lưu. */
    boolean existsByUsername(String username);

    /** Kiểm tra email (đã chuẩn hóa) đã thuộc tài khoản nào chưa, trước khi liên kết hoặc đổi email. */
    boolean existsByEmail(String email);

    /** Tìm tài khoản theo email đã chuẩn hóa, dùng cho luồng quên mật khẩu. */
    Optional<UserAccount> findByEmail(String email);

    /** Lúc khởi động: đã có admin thì không tạo admin đầu tiên nữa (ADR-0030). */
    boolean existsByRole(Role role);

    /**
     * Danh sách người dùng cho admin. {@code pattern} là chuỗi {@code LIKE} chữ thường đã có {@code %} hai đầu; không
     * tìm thì truyền {@code "%"}.
     */
    @Query("""
            select u from UserAccount u
            where (:role is null or u.role = :role)
              and (:status is null or u.status = :status)
              and (lower(u.username) like :pattern or lower(u.fullName) like :pattern)""")
    Page<UserAccount> search(@Param("role") Role role, @Param("status") AccountStatus status,
                             @Param("pattern") String pattern, Pageable pageable);

    long countByRole(Role role);

    long countByStatus(AccountStatus status);
}
