package vn.exampractice.shared.storage;

import java.nio.file.Path;
import java.util.Optional;

/**
 * Nơi lưu file của ứng dụng (ADR-0023). File đã lưu không bao giờ bị sửa: đổi nội dung là lưu file mới với
 * key mới, nên ai đang giữ key cũ (ví dụ bản chụp đề của kỳ thi) vẫn thấy đúng file cũ.
 *
 * <p>Bản đầu ghi vào một thư mục trên máy chạy backend ({@link LocalFileStorage}); chuyển sang S3 thì viết
 * bản cài đặt khác, module không phải sửa.
 */
public interface FileStorage {

    /** Lưu nội dung thành file mới, trả key để lưu vào dữ liệu và dựng đường dẫn. */
    FileKey save(byte[] content, FileType type);

    /** File đã lưu có tồn tại không. */
    boolean exists(FileKey key);

    /** Đường dẫn tới file để trả về; rỗng nếu không có. */
    Optional<Path> find(FileKey key);
}
