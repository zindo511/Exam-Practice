package vn.exampractice.examdesign.internal;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.storage.FileKey;
import vn.exampractice.shared.storage.FileStorage;
import vn.exampractice.shared.storage.FileType;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ImageServiceTest {

    private final FileStorage storage = mock(FileStorage.class);
    private final ImageService service = new ImageService(storage);

    @Test
    void saves_image_with_detected_type_and_returns_key_and_url() {
        byte[] svg = "<svg></svg>".getBytes(StandardCharsets.UTF_8);
        FileKey key = new FileKey("0123456789abcdef0123456789abcdef.svg", FileType.SVG);
        when(storage.save(svg, FileType.SVG)).thenReturn(key);

        ImageResponse response = service.upload(svg);

        assertThat(response.key()).isEqualTo(key.value());
        assertThat(response.url()).isEqualTo("/api/files/" + key.value());
    }

    @Test
    void rejects_content_that_is_not_supported_image_without_saving() {
        byte[] text = "không phải ảnh".getBytes(StandardCharsets.UTF_8);

        assertThatThrownBy(() -> service.upload(text))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ExamDesignErrorCode.IMAGE_TYPE_NOT_SUPPORTED));
        verify(storage, never()).save(any(), any());
    }
}
