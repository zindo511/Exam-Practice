package vn.exampractice.examdesign.internal;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Tải ảnh cho câu hỏi (ADR-0023). Chỉ TEACHER gọi được (SecurityConfig, tiền tố {@code /api/design/**}).
 * Ảnh không thuộc riêng giáo viên nào: ai có key thì xem được, nên không cần kiểm tra quyền theo dữ liệu.
 */
@RestController
@RequestMapping("/api/design/images")
class ImageController {

    private final ImageService imageService;

    ImageController(ImageService imageService) {
        this.imageService = imageService;
    }

    /** Body {@code multipart/form-data} có phần {@code file}. 201 kèm {@code Location} trỏ tới ảnh. */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ResponseEntity<ImageResponse> upload(@RequestPart("file") MultipartFile file) {
        ImageResponse created = imageService.upload(readBytes(file));
        return ResponseEntity.created(URI.create(created.url())).body(created);
    }

    private static byte[] readBytes(MultipartFile file) {
        try {
            return file.getBytes();
        } catch (IOException e) {
            throw new UncheckedIOException("Không đọc được file tải lên", e);
        }
    }
}
