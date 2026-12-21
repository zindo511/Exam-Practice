package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.List;

/**
 * Phần tóm tắt trên bảng điểm của giáo viên. Mỗi học sinh tính một lần, dù làm nhiều lần (ADR-0026).
 *
 * @param participantCount số học sinh đã vào kỳ thi
 * @param notJoinedCount   được giao qua lớp mà chưa vào, hoặc vắng thi nếu kỳ thi đã đóng; không tính vào điểm
 * @param notStartedCount  đã vào phòng chờ nhưng chưa làm lần nào
 * @param inProgressCount  lần mới nhất đang làm
 * @param finishedCount    lần mới nhất đã kết thúc (nộp, hết giờ hoặc bị khóa)
 * @param averageScore     trung bình điểm đại diện (cao nhất) của các học sinh có ít nhất một lần đã kết thúc,
 *                         2 chữ số thập phân; rỗng nếu chưa có ai
 * @param highestScore     rỗng nếu chưa có lần nào kết thúc
 * @param lowestScore      điểm đại diện thấp nhất; rỗng nếu chưa có lần nào kết thúc
 */
record ResultSummary(
        long participantCount,
        long notJoinedCount,
        long notStartedCount,
        long inProgressCount,
        long finishedCount,
        BigDecimal averageScore,
        BigDecimal highestScore,
        BigDecimal lowestScore) {

    /**
     * @param participantCount số học sinh đã tham gia
     * @param notJoinedCount   số học sinh được giao mà chưa tham gia
     * @param attempts         mọi lần làm của những học sinh đang tính
     */
    static ResultSummary of(long participantCount, long notJoinedCount, List<Attempt> attempts) {
        Collection<StudentAttempts> students = StudentAttempts.byStudent(attempts).values();
        long inProgress = 0;
        List<BigDecimal> scores = new ArrayList<>();
        for (StudentAttempts student : students) {
            if (!student.latest().getStatus().isFinished()) {
                inProgress++;
            }
            if (student.best() != null) {
                scores.add(student.best().getScore());
            }
        }
        long notStarted = participantCount - students.size();
        long finished = students.size() - inProgress;

        if (scores.isEmpty()) {
            return new ResultSummary(participantCount, notJoinedCount, notStarted, inProgress, finished,
                    null, null, null);
        }
        BigDecimal total = BigDecimal.ZERO;
        for (BigDecimal score : scores) {
            total = total.add(score);
        }
        BigDecimal average = total.divide(BigDecimal.valueOf(scores.size()), Grading.SCORE_SCALE, RoundingMode.HALF_UP);
        return new ResultSummary(participantCount, notJoinedCount, notStarted, inProgress, finished,
                average, Collections.max(scores), Collections.min(scores));
    }
}
