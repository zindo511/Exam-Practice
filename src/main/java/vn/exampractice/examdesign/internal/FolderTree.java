package vn.exampractice.examdesign.internal;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

/**
 * Cây thư mục của một giáo viên, dựng từ mọi thư mục của người đó (vài chục dòng, tải một lần).
 * Trả lời các câu hỏi cần cả cây: cấp, chiều cao cây con, vòng lặp, trùng tên cùng cha.
 *
 * <p>Cấp đếm từ 1 ở thư mục gốc; "cấp" của gốc ảo ({@code null}) là 0.
 */
final class FolderTree {

    private final Map<Long, ExamFolder> byId = new HashMap<>();
    private final Map<Long, List<ExamFolder>> children = new HashMap<>();

    FolderTree(List<ExamFolder> folders) {
        for (ExamFolder folder : folders) {
            byId.put(folder.getId(), folder);
            children.computeIfAbsent(folder.getParentId(), key -> new ArrayList<>()).add(folder);
        }
    }

    /** Số cấp từ gốc tới thư mục này; {@code null} là 0. */
    int depthOf(Long folderId) {
        int depth = 0;
        Long current = folderId;
        while (current != null && depth <= byId.size()) {
            depth++;
            current = byId.get(current).getParentId();
        }
        return depth;
    }

    /** Số cấp của cây con bắt đầu từ thư mục này, tính cả chính nó (thư mục lá là 1). */
    int heightOf(Long folderId) {
        int tallest = 0;
        for (ExamFolder child : children.getOrDefault(folderId, List.of())) {
            tallest = Math.max(tallest, heightOf(child.getId()));
        }
        return tallest + 1;
    }

    /** {@code candidate} là chính {@code folderId} hoặc nằm trong cây con của nó. */
    boolean isSelfOrDescendant(Long candidate, Long folderId) {
        Long current = candidate;
        int steps = 0;
        while (current != null && steps++ <= byId.size()) {
            if (current.equals(folderId)) {
                return true;
            }
            current = byId.get(current).getParentId();
        }
        return false;
    }

    /** Thư mục cùng cha đã có tên này (không phân biệt hoa thường), trừ chính {@code exceptId}. */
    boolean nameTaken(Long parentId, String name, Long exceptId) {
        String wanted = name.toLowerCase(Locale.ROOT);
        return children.getOrDefault(parentId, List.of()).stream()
                .filter(folder -> !Objects.equals(folder.getId(), exceptId))
                .anyMatch(folder -> folder.getName().toLowerCase(Locale.ROOT).equals(wanted));
    }

    boolean hasChildren(Long folderId) {
        return !children.getOrDefault(folderId, List.of()).isEmpty();
    }
}
