package vn.exampractice.examdesign.internal;

import org.springframework.stereotype.Service;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.storage.FileKey;
import vn.exampractice.shared.storage.FileStorage;
import vn.exampractice.shared.storage.FileType;

/**
 * Tải ảnh cho câu hỏi (ADR-0023). Dung lượng tối đa do giới hạn multipart chặn trước khi tới đây
 * ({@code spring.servlet.multipart.max-file-size}); ở đây chỉ kiểm tra nội dung đúng là ảnh được hỗ trợ.
 *
 * <p>Không lưu bảng ảnh: key được lưu vào câu hỏi khi giáo viên lưu câu. Ảnh tải lên mà không dùng thì nằm lại
 * trên ổ đĩa; MVP chưa dọn.
 */
@Service
class ImageService {

    private final FileStorage storage;

    ImageService(FileStorage storage) {
        this.storage = storage;
    }

    ImageResponse upload(byte[] content) {
        FileType type = FileType.detect(content)
                .orElseThrow(() -> new BusinessException(ExamDesignErrorCode.IMAGE_TYPE_NOT_SUPPORTED));
        FileKey key = storage.save(content, type);
        return ImageResponse.of(key);
    }
}
