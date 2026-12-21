package vn.exampractice.examination.internal;

import java.time.Instant;
import java.util.List;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body của {@code POST /api/exam/sessions}: đề dùng cho kỳ thi, giờ mở và giờ đóng. Tiêu đề được
 * sao chép từ đề, thời lượng chụp từ đề lúc mở.
 *
 * @param startAt          lúc hệ thống tự mở kỳ thi; giáo viên vẫn mở sớm được
 * @param endAt            lúc kỳ thi đóng; phải ở tương lai
 * @param resultVisibility học sinh được xem gì sau khi bài kết thúc; đổi được sau
 * @param proctored        có giám sát không (ADR-0022); bỏ trống là có. Đổi được sau
 * @param maxScore         thang điểm 1–100; bỏ trống là 10. Không đổi được sau khi tạo
 * @param maxAttempts      số lần mỗi học sinh được làm bài, 1–100, 0 là không giới hạn; bỏ trống là 1 (ADR-0026).
 *                         Đổi được sau
 * @param shuffleQuestions có đảo thứ tự câu hỏi không; bỏ trống là không. Đổi được sau (áp dụng cho lượt mới)
 * @param shuffleOptions   có đảo thứ tự lựa chọn câu trắc nghiệm không; bỏ trống là không. Đổi được sau (áp dụng cho
 *                         lượt mới)
 * @param accessMode       ai vào được (ADR-0037); bỏ trống là {@code CODE}. Không đổi được sau khi tạo
 * @param classroomIds     các lớp được giao; bắt buộc với {@code CLASS}, phải trống với {@code CODE}. Đổi được sau
 */
record SessionRequest(
        @NotNull(message = "Không được để trống")
        Long examId,

        @NotNull(message = "Không được để trống")
        Instant startAt,

        @NotNull(message = "Không được để trống")
        @Future(message = "Phải ở tương lai")
        Instant endAt,

        @NotNull(message = "Không được để trống")
        ResultVisibility resultVisibility,

        Boolean proctored,

        @Min(value = ExamSession.MIN_MAX_SCORE, message = "Thang điểm từ 1 đến 100")
        @Max(value = ExamSession.MAX_MAX_SCORE, message = "Thang điểm từ 1 đến 100")
        Integer maxScore,

        @Min(value = ExamSession.UNLIMITED_ATTEMPTS, message = "Số lần làm bài từ 1 đến 100, hoặc 0 là không giới hạn")
        @Max(value = ExamSession.MAX_ATTEMPTS_LIMIT, message = "Số lần làm bài từ 1 đến 100, hoặc 0 là không giới hạn")
        Integer maxAttempts,

        Boolean shuffleQuestions,

        Boolean shuffleOptions,

        AccessMode accessMode,

        @Size(max = MAX_CLASSROOMS, message = "Tối đa 50 lớp")
        List<@NotNull(message = "Không được để trống") Long> classroomIds) {

    static final int MAX_CLASSROOMS = 50;

    /** Ai vào được: giá trị gửi lên, hoặc vào bằng mã nếu bỏ trống. */
    AccessMode accessModeOrDefault() {
        return accessMode == null ? AccessMode.CODE : accessMode;
    }

    /** Thang điểm thật sự dùng: giá trị gửi lên, hoặc 10 nếu bỏ trống. */
    int maxScoreOrDefault() {
        return maxScore == null ? ExamSession.DEFAULT_MAX_SCORE : maxScore;
    }

    /** Số lần được làm bài: giá trị gửi lên, hoặc 1 nếu bỏ trống. */
    int maxAttemptsOrDefault() {
        return maxAttempts == null ? ExamSession.DEFAULT_MAX_ATTEMPTS : maxAttempts;
    }

    /** Có giám sát không: giá trị gửi lên, hoặc có nếu bỏ trống. */
    boolean proctoredOrDefault() {
        return proctored == null || proctored;
    }

    /** Có đảo thứ tự câu hỏi không: giá trị gửi lên, hoặc không nếu bỏ trống. */
    boolean shuffleQuestionsOrDefault() {
        return Boolean.TRUE.equals(shuffleQuestions);
    }

    /** Có đảo thứ tự lựa chọn câu trắc nghiệm không: giá trị gửi lên, hoặc không nếu bỏ trống. */
    boolean shuffleOptionsOrDefault() {
        return Boolean.TRUE.equals(shuffleOptions);
    }

    /** Kỳ thi {@code CODE} kèm lớp bị từ chối, để không vô tình mở cho mọi người có mã. */
    @AssertTrue(message = "Kỳ thi giao cho lớp phải chọn ít nhất một lớp; kỳ thi vào bằng mã thì không chọn lớp")
    boolean isClassroomsMatchAccessMode() {
        boolean hasClassrooms = classroomIds != null && !classroomIds.isEmpty();
        return hasClassrooms == (accessModeOrDefault() == AccessMode.CLASS);
    }

    /** Khi một trong hai mốc còn trống thì bỏ qua, vì lỗi đã được báo ở field đó. */
    @AssertTrue(message = "Giờ mở phải trước giờ đóng")
    boolean isStartBeforeEnd() {
        return startAt == null || endAt == null || startAt.isBefore(endAt);
    }
}
