package vn.exampractice.identity;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;

import vn.exampractice.identity.dto.EmailContact;
import vn.exampractice.identity.dto.UserSummary;

/**
 * Cổng gọi đồng bộ cho module khác (ADR-0004). Ví dụ: lấy tên của nhiều user theo danh sách ID,
 * gom ID gọi một lần (ADR-0007).
 */
public interface IdentityApi {

    /**
     * Thông tin của nhiều user trong một truy vấn, theo ID. ID không tồn tại thì không có trong kết quả.
     *
     * @param ids danh sách ID cần lấy; rỗng thì trả map rỗng, không truy vấn
     */
    Map<Long, UserSummary> findUsers(Collection<Long> ids);

    /**
     * Địa chỉ để gửi thư cho một user; rỗng khi user không tồn tại, chưa liên kết email hoặc tài khoản không ở trạng
     * thái hoạt động. Tách khỏi {@link UserSummary} để module khác không nhận email khi không cần (ADR-0038).
     */
    Optional<EmailContact> findEmailContact(Long userId);
}
