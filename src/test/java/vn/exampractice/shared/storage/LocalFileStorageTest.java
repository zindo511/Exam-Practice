package vn.exampractice.shared.storage;

import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import static org.assertj.core.api.Assertions.assertThat;

class LocalFileStorageTest {

    @TempDir
    Path dir;

    @Test
    void creates_missing_directory() {
        Path nested = dir.resolve("a/b");

        new LocalFileStorage(nested.toString());

        assertThat(nested).isDirectory();
    }

    @Test
    void saves_and_finds_file() throws Exception {
        LocalFileStorage storage = new LocalFileStorage(dir.toString());

        FileKey key = storage.save(new byte[] {1, 2, 3}, FileType.PNG);

        assertThat(storage.exists(key)).isTrue();
        assertThat(storage.find(key)).hasValueSatisfying(path ->
                assertThat(path.getFileName().toString()).isEqualTo(key.value()));
        assertThat(Files.readAllBytes(dir.resolve(key.value()))).containsExactly(1, 2, 3);
    }

    @Test
    void each_save_gets_new_key() {
        LocalFileStorage storage = new LocalFileStorage(dir.toString());

        FileKey first = storage.save(new byte[] {1}, FileType.PNG);
        FileKey second = storage.save(new byte[] {1}, FileType.PNG);

        assertThat(second).isNotEqualTo(first);
    }

    @Test
    void missing_file_is_empty() {
        LocalFileStorage storage = new LocalFileStorage(dir.toString());
        FileKey key = FileKey.random(FileType.SVG);

        assertThat(storage.exists(key)).isFalse();
        assertThat(storage.find(key)).isEmpty();
    }
}
