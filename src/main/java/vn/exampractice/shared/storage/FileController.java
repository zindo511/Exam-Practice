package vn.exampractice.shared.storage;

import java.time.Duration;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.error.CommonErrorCode;

/**
 * Trả file đã lưu, ví dụ ảnh của câu hỏi (ADR-0023).
 *
 * <ul>
 *   <li><b>Không cần đăng nhập:</b> thẻ {@code <img>} không gửi được token JWT. Key là UUID ngẫu nhiên nên
 *       không đoán được; ai có đường dẫn thì xem được file.</li>
 *   <li><b>Cache mãi mãi:</b> file không bao giờ đổi, nên màn làm bài tải lại định kỳ cũng không tải lại ảnh.</li>
 *   <li><b>Chặn script:</b> SVG có thể chứa JavaScript. Qua {@code <img>} thì trình duyệt không chạy, nhưng mở
 *       thẳng đường dẫn thì có; {@code sandbox} và {@code default-src 'none'} chặn trường hợp đó.</li>
 * </ul>
 */
@RestController
@RequestMapping("/api/files")
class FileController {

    static final String CONTENT_SECURITY_POLICY = "default-src 'none'; style-src 'unsafe-inline'; sandbox";

    private final FileStorage storage;

    FileController(FileStorage storage) {
        this.storage = storage;
    }

    /** Key sai dạng hay file không có đều trả {@code NOT_FOUND}, không nói rõ lý do. */
    @GetMapping("/{key}")
    ResponseEntity<Resource> file(@PathVariable String key) {
        FileKey fileKey = FileKey.parse(key).orElseThrow(() -> new BusinessException(CommonErrorCode.NOT_FOUND));
        Resource body = storage.find(fileKey)
                .map(FileSystemResource::new)
                .orElseThrow(() -> new BusinessException(CommonErrorCode.NOT_FOUND));
        return ResponseEntity.ok()
                .contentType(fileKey.type().mediaType())
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .header("Content-Security-Policy", CONTENT_SECURITY_POLICY)
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .body(body);
    }
}
