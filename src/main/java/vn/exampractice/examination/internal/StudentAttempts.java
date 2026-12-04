package vn.exampractice.examination.internal;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Các lần làm của một học sinh trong một kỳ thi, gom lại (ADR-0026).
 *
 * @param latest lần mới nhất: trạng thái hiện tại của học sinh (đang làm, đã nộp…)
 * @param best   lần đại diện: điểm cao nhất trong các lần đã kết thúc, cùng điểm thì lần sớm hơn; rỗng nếu chưa
 *               có lần nào kết thúc. Dùng để xếp hạng và tính thống kê
 * @param count  số lần đã bắt đầu, kể cả lần đang làm
 */
record StudentAttempts(Attempt latest, Attempt best, int count) {

    private static final Comparator<Attempt> BEST_FIRST = Comparator.comparing(Attempt::getScore).reversed()
            .thenComparingInt(Attempt::getAttemptNumber);

    StudentAttempts {
        Objects.requireNonNull(latest, "latest");
    }

    /**
     * @param attempts các lần làm của <b>một</b> học sinh trong <b>một</b> kỳ thi, không rỗng
     */
    static StudentAttempts of(Collection<Attempt> attempts) {
        Attempt latest = attempts.stream().max(Comparator.comparingInt(Attempt::getAttemptNumber))
                .orElseThrow(() -> new IllegalArgumentException("attempts must not be empty"));
        Attempt best = attempts.stream().filter(a -> a.getStatus().isFinished()).min(BEST_FIRST).orElse(null);
        return new StudentAttempts(latest, best, attempts.size());
    }

    /** Gom các lần làm của <b>một</b> kỳ thi theo học sinh. */
    static Map<Long, StudentAttempts> byStudent(Collection<Attempt> attempts) {
        return group(attempts, true);
    }

    /** Gom các lần làm của <b>một</b> học sinh theo kỳ thi. */
    static Map<Long, StudentAttempts> bySession(Collection<Attempt> attempts) {
        return group(attempts, false);
    }

    private static Map<Long, StudentAttempts> group(Collection<Attempt> attempts, boolean byStudent) {
        Map<Long, List<Attempt>> grouped = new HashMap<>();
        for (Attempt attempt : attempts) {
            Long key = byStudent ? attempt.getStudentId() : attempt.getSessionId();
            grouped.computeIfAbsent(key, k -> new ArrayList<>()).add(attempt);
        }
        Map<Long, StudentAttempts> result = new HashMap<>();
        grouped.forEach((key, list) -> result.put(key, of(list)));
        return result;
    }
}
