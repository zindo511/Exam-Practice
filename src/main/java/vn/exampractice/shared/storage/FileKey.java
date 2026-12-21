package vn.exampractice.shared.storage;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Tên file đã lưu: 32 ký tự hex của một UUID ngẫu nhiên cộng đuôi, ví dụ {@code 3f2a…c91.svg} (ADR-0023).
 * Không đoán được, nên đường dẫn ảnh không cần đăng nhập. Chỉ chấp nhận đúng dạng này, để key gửi lên không
 * trỏ ra ngoài thư mục lưu (như {@code ../}).
 */
public record FileKey(String value, FileType type) {

    private static final Pattern FORMAT = Pattern.compile("([0-9a-f]{32})\\.([a-z]{3,4})");

    /** Key mới, ngẫu nhiên. */
    public static FileKey random(FileType type) {
        String id = UUID.randomUUID().toString().replace("-", "");
        return new FileKey(id + "." + type.extension(), type);
    }

    /** Đường dẫn hiện file (FileController), không cần đăng nhập; rỗng nếu {@code value} rỗng. */
    public static String urlOf(String value) {
        return value == null ? null : "/api/files/" + value;
    }

    /**
     * Đường dẫn của từng key, giữ thứ tự; key rỗng thành phần tử {@code null}. Danh sách rỗng hoặc không có thì trả
     * {@code null} (dùng cho hình của từng lựa chọn, ADR-0036).
     */
    public static List<String> urlsOf(List<String> values) {
        if (values == null || values.isEmpty()) {
            return null;
        }
        List<String> urls = new ArrayList<>(values.size());
        for (String value : values) {
            urls.add(urlOf(value));
        }
        return Collections.unmodifiableList(urls);
    }

    /** Đọc key gửi lên; rỗng nếu sai dạng hoặc đuôi không được hỗ trợ. */
    public static Optional<FileKey> parse(String value) {
        if (value == null) {
            return Optional.empty();
        }
        Matcher matcher = FORMAT.matcher(value);
        if (!matcher.matches()) {
            return Optional.empty();
        }
        return FileType.fromExtension(matcher.group(2)).map(type -> new FileKey(value, type));
    }
}
