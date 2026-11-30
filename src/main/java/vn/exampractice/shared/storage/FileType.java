package vn.exampractice.shared.storage;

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
}
