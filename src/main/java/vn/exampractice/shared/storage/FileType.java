package vn.exampractice.shared.storage;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Optional;

import org.springframework.http.MediaType;

/** Loại file được lưu (ADR-0023). Đuôi file trong key quyết định kiểu nội dung trả về. */
public enum FileType {

    PNG("png", MediaType.IMAGE_PNG),
    JPEG("jpg", MediaType.IMAGE_JPEG),
    WEBP("webp", MediaType.parseMediaType("image/webp")),
    SVG("svg", MediaType.parseMediaType("image/svg+xml"));

    private final String extension;
    private final MediaType mediaType;

    FileType(String extension, MediaType mediaType) {
        this.extension = extension;
        this.mediaType = mediaType;
    }

    public String extension() {
        return extension;
    }

    public MediaType mediaType() {
        return mediaType;
    }

    static Optional<FileType> fromExtension(String extension) {
        return Arrays.stream(values()).filter(type -> type.extension.equals(extension)).findFirst();
    }

    /** Số byte đầu của SVG được đọc để tìm thẻ {@code <svg}; phần đầu có thể là khai báo XML và chú thích. */
    private static final int SVG_HEAD_BYTES = 4096;

    /**
     * Nhận loại ảnh theo nội dung file, không theo tên hay {@code Content-Type} trình duyệt gửi (người gửi đặt
     * gì cũng được). Rỗng nếu không phải loại được hỗ trợ.
     */
    public static Optional<FileType> detect(byte[] content) {
        if (startsWith(content, 0, 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A)) {
            return Optional.of(PNG);
        }
        if (startsWith(content, 0, 0xFF, 0xD8, 0xFF)) {
            return Optional.of(JPEG);
        }
        if (startsWith(content, 0, 'R', 'I', 'F', 'F') && startsWith(content, 8, 'W', 'E', 'B', 'P')) {
            return Optional.of(WEBP);
        }
        return isSvg(content) ? Optional.of(SVG) : Optional.empty();
    }

    private static boolean startsWith(byte[] content, int offset, int... expected) {
        if (content.length < offset + expected.length) {
            return false;
        }
        for (int i = 0; i < expected.length; i++) {
            if ((content[offset + i] & 0xFF) != expected[i]) {
                return false;
            }
        }
        return true;
    }

    /** Văn bản bắt đầu bằng {@code <} (sau BOM và khoảng trắng) và có thẻ {@code <svg} ở phần đầu. */
    private static boolean isSvg(byte[] content) {
        String head = new String(content, 0, Math.min(content.length, SVG_HEAD_BYTES), StandardCharsets.UTF_8)
                .replace("\uFEFF", "")
                .strip();
        return head.startsWith("<") && head.contains("<svg");
    }
}
