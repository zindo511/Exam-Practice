package vn.exampractice.shared.storage;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class FileTypeTest {

    @Test
    void detects_png_jpeg_webp_by_content() {
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0};
        byte[] jpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0};
        byte[] webp = {'R', 'I', 'F', 'F', 1, 2, 3, 4, 'W', 'E', 'B', 'P', 'V', 'P', '8'};

        assertThat(FileType.detect(png)).contains(FileType.PNG);
        assertThat(FileType.detect(jpeg)).contains(FileType.JPEG);
        assertThat(FileType.detect(webp)).contains(FileType.WEBP);
    }

    @Test
    void detects_svg_with_xml_declaration_bom_and_comment() {
        assertThat(FileType.detect(utf8("<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>"))).contains(FileType.SVG);
        assertThat(FileType.detect(utf8("﻿  <?xml version=\"1.0\"?>\n<!-- TikZ -->\n<svg></svg>")))
                .contains(FileType.SVG);
    }

    /** Đặt tên .png cho file khác cũng không qua được: chỉ xét nội dung. */
    @Test
    void rejects_other_content() {
        assertThat(FileType.detect(new byte[0])).isEmpty();
        assertThat(FileType.detect(utf8("<html><body>không phải ảnh</body></html>"))).isEmpty();
        assertThat(FileType.detect(utf8("svg nhưng không bắt đầu bằng thẻ <svg>"))).isEmpty();
        assertThat(FileType.detect(new byte[] {'G', 'I', 'F', '8', '9', 'a'})).isEmpty();
        assertThat(FileType.detect(new byte[] {(byte) 0x89, 'P', 'N'})).isEmpty();
    }

    private static byte[] utf8(String text) {
        return text.getBytes(StandardCharsets.UTF_8);
    }
}
