package vn.exampractice.shared.storage;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class FileKeyTest {

    @Test
    void random_key_has_32_hex_characters_and_extension() {
        FileKey key = FileKey.random(FileType.SVG);

        assertThat(key.value()).matches("[0-9a-f]{32}\\.svg");
        assertThat(key.type()).isEqualTo(FileType.SVG);
        assertThat(FileKey.random(FileType.SVG)).isNotEqualTo(key);
    }

    @Test
    void parse_reads_valid_key() {
        String value = "0123456789abcdef0123456789abcdef.jpg";

        assertThat(FileKey.parse(value)).contains(new FileKey(value, FileType.JPEG));
    }

    /** Key chỉ được đúng dạng, để không trỏ ra ngoài thư mục lưu. */
    @Test
    void parse_rejects_other_forms() {
        assertThat(FileKey.parse(null)).isEmpty();
        assertThat(FileKey.parse("../../etc/passwd")).isEmpty();
        assertThat(FileKey.parse("../0123456789abcdef0123456789abcdef.png")).isEmpty();
        assertThat(FileKey.parse("0123456789ABCDEF0123456789ABCDEF.png")).isEmpty();
        assertThat(FileKey.parse("0123456789abcdef0123456789abcdef.exe")).isEmpty();
        assertThat(FileKey.parse("0123456789abcdef.png")).isEmpty();
    }
}
