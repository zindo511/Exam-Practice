package vn.exampractice.shared.storage;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Lưu file vào thư mục {@code app.storage.dir} (biến {@code STORAGE_DIR}). Thư mục này là dữ liệu như
 * database: đặt ngoài thư mục code, giữ qua mỗi lần deploy, và sao lưu cùng database (ADR-0023).
 */
@Component
class LocalFileStorage implements FileStorage {

    private final Path root;

    LocalFileStorage(@Value("${app.storage.dir}") String dir) {
        this.root = Path.of(dir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(root);
        } catch (IOException e) {
            throw new UncheckedIOException("Không tạo được thư mục lưu file " + root, e);
        }
    }

    @Override
    public FileKey save(byte[] content, FileType type) {
        FileKey key = FileKey.random(type);
        Path target = root.resolve(key.value());
        try {
            // CREATE_NEW: không bao giờ ghi đè file đã có.
            Files.write(target, content, StandardOpenOption.CREATE_NEW);
        } catch (IOException e) {
            throw new UncheckedIOException("Không lưu được file " + target, e);
        }
        return key;
    }

    @Override
    public boolean exists(FileKey key) {
        return Files.isRegularFile(root.resolve(key.value()));
    }

    @Override
    public Optional<Path> find(FileKey key) {
        Path path = root.resolve(key.value());
        return Files.isRegularFile(path) ? Optional.of(path) : Optional.empty();
    }
}
