package vn.exampractice.shared.storage;

import java.nio.file.Path;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.error.CommonErrorCode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class FileControllerTest {

    private static final String SVG_KEY = "0123456789abcdef0123456789abcdef.svg";

    private final FileStorage storage = mock(FileStorage.class);
    private final FileController controller = new FileController(storage);

    @Test
    void returns_file_with_type_long_cache_and_script_blocking_headers() {
        when(storage.find(new FileKey(SVG_KEY, FileType.SVG))).thenReturn(Optional.of(Path.of("hinh.svg")));

        ResponseEntity<Resource> response = controller.file(SVG_KEY);

        HttpHeaders headers = response.getHeaders();
        assertThat(headers.getContentType()).isEqualTo(FileType.SVG.mediaType());
        assertThat(headers.getCacheControl()).contains("max-age=31536000", "public", "immutable");
        assertThat(headers.getFirst("Content-Security-Policy")).isEqualTo(FileController.CONTENT_SECURITY_POLICY);
        assertThat(headers.getFirst("X-Content-Type-Options")).isEqualTo("nosniff");
    }

    @Test
    void missing_file_is_not_found() {
        when(storage.find(any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> controller.file(SVG_KEY))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(CommonErrorCode.NOT_FOUND));
    }

    @Test
    void invalid_key_is_not_found_without_touching_storage() {
        assertThatThrownBy(() -> controller.file("..%2F..%2Fetc%2Fpasswd"))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(CommonErrorCode.NOT_FOUND));
        verify(storage, never()).find(any());
    }
}
