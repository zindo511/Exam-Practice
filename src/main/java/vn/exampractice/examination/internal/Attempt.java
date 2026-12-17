package vn.exampractice.examination.internal;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import vn.exampractice.shared.error.BusinessException;

/**
 * Bài làm của một học sinh trong một kỳ thi (bảng {@code exam_attempt}), vòng đời theo
 * state-machines.md mục 2: {@code IN_PROGRESS} rồi kết thúc ở {@code SUBMITTED}, {@code EXPIRED} hoặc
 * {@code LOCKED}. Cả ba trạng thái kết thúc đều đã được chấm điểm.
 *
 * <p>Hạn chót tính một lần lúc bắt đầu theo giờ server và lưu sẵn (ADR-0013). Mọi thao tác ghi kiểm
 * tra trạng thái và hạn chót, cho phép trễ {@link #GRACE 5 giây} để bù độ trễ mạng.
 *
 * <p>Đáp án là danh sách con {@code @OneToMany} ({@link Answer}, README 6.8: tối đa bằng số câu của đề).
 * {@code @Version} phát hiện thao tác ghi song song; service tải bài làm với khóa
 * {@code OPTIMISTIC_FORCE_INCREMENT} để sửa một đáp án cũng tăng version (ADR-0017).
 */
@Entity
@Table(name = "exam_attempt")
class Attempt {

    /** Ân hạn sau hạn chót cho lưu đáp án và nộp bài (ADR-0013). */
    static final Duration GRACE = Duration.ofSeconds(5);

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "session_id", nullable = false, updatable = false)
    private Long sessionId;

    @Column(name = "student_id", nullable = false, updatable = false)
    private Long studentId;

    /** Lần thứ mấy của học sinh trong kỳ thi, từ 1 (ADR-0026). */
    @Column(name = "attempt_number", nullable = false, updatable = false)
    private int attemptNumber;

    /**
     * Lần mới nhất của học sinh trong kỳ thi. Bảng điểm, màn giám sát và "Kỳ thi của tôi" đọc trạng thái từ
     * lần này; bắt đầu lần mới thì lần trước thôi là mới nhất ({@link #supersede}).
     */
    @Column(nullable = false)
    private boolean latest;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AttemptStatus status;

    @Column(name = "started_at", nullable = false, updatable = false)
    private Instant startedAt;

    @Column(nullable = false)
    private Instant deadline;

    /** Lúc bài kết thúc: lúc nộp, hoặc hạn chót khi hết giờ; rỗng khi đang làm. */
    @Column(name = "submitted_at")
    private Instant submittedAt;

    /** Số câu đúng hoàn toàn (câu đúng sai phải đúng cả 4 ý); rỗng khi đang làm. Điểm lấy từ {@link #score}. */
    @Column(name = "correct_count")
    private Integer correctCount;

    /** Điểm theo thang của kỳ thi; rỗng khi đang làm. */
    @Column(precision = 5, scale = Grading.SCORE_SCALE)
    private BigDecimal score;

    /** Seed đảo thứ tự câu hỏi của bài làm này; rỗng nếu không đảo. */
    @Column(name = "question_order_seed", updatable = false)
    private Long questionOrderSeed;

    /** Seed đảo thứ tự lựa chọn câu trắc nghiệm của bài làm này; rỗng nếu không đảo. */
    @Column(name = "option_order_seed", updatable = false)
    private Long optionOrderSeed;

    @Version
    @Column(nullable = false)
    private long version;

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "attempt_id", nullable = false)
    private List<Answer> answers = new ArrayList<>();

    /** Chỉ dành cho JPA. */
    protected Attempt() {
    }

    private Attempt(Long sessionId, Long studentId, int attemptNumber, Instant startedAt, Instant deadline,
                    Long questionOrderSeed, Long optionOrderSeed) {
        this.sessionId = sessionId;
        this.studentId = studentId;
        this.attemptNumber = attemptNumber;
        this.latest = true;
        this.startedAt = startedAt;
        this.deadline = deadline;
        this.questionOrderSeed = questionOrderSeed;
        this.optionOrderSeed = optionOrderSeed;
        this.status = AttemptStatus.IN_PROGRESS;
    }

    /**
     * Bắt đầu một lần làm bài không đảo thứ tự câu hỏi hay đáp án.
     */
    static Attempt start(Long sessionId, Long studentId, int attemptNumber, int durationMinutes,
                         Instant sessionEndAt, Instant now) {
        return start(sessionId, studentId, attemptNumber, durationMinutes, sessionEndAt, now, null, null);
    }

    /**
     * Bắt đầu một lần làm bài. Hạn chót = {@code min(now + thời lượng, giờ đóng kỳ thi)} (ADR-0013). Các
     * điều kiện cần dữ liệu khác (kỳ thi đang mở, đã tham gia, lần trước đã kết thúc, còn lượt) do service
     * kiểm tra.
     *
     * @param attemptNumber     lần thứ mấy của học sinh trong kỳ thi, từ 1 (ADR-0026)
     * @param questionOrderSeed seed đảo thứ tự câu hỏi; {@code null} nếu không đảo
     * @param optionOrderSeed   seed đảo thứ tự lựa chọn câu trắc nghiệm; {@code null} nếu không đảo
     */
    static Attempt start(Long sessionId, Long studentId, int attemptNumber, int durationMinutes,
                         Instant sessionEndAt, Instant now, Long questionOrderSeed, Long optionOrderSeed) {
        Objects.requireNonNull(sessionId, "sessionId");
        Objects.requireNonNull(studentId, "studentId");
        Objects.requireNonNull(now, "now");
        if (attemptNumber < 1) {
            throw new IllegalArgumentException("attemptNumber must be positive");
        }
        if (durationMinutes < 1) {
            throw new IllegalArgumentException("durationMinutes must be positive");
        }
        Instant byDuration = now.plus(Duration.ofMinutes(durationMinutes));
        Instant deadline = byDuration.isBefore(sessionEndAt) ? byDuration : sessionEndAt;
        if (!now.isBefore(deadline)) {
            throw new IllegalArgumentException("deadline must be after start");
        }
        return new Attempt(sessionId, studentId, attemptNumber, now, deadline, questionOrderSeed, optionOrderSeed);
    }

    /**
     * Thôi là lần mới nhất, vì học sinh bắt đầu lần tiếp theo (ADR-0026). Chỉ lần đã kết thúc mới nhường chỗ:
     * bài đang làm luôn là lần mới nhất. Đổi cờ này cũng tăng version, nên hai lần bấm "Làm lại" cùng lúc
     * đụng nhau và lần sau được thử lại (ADR-0017).
     */
    void supersede() {
        if (status == AttemptStatus.IN_PROGRESS) {
            throw new IllegalStateException("Attempt " + id + " is still in progress");
        }
        this.latest = false;
    }

    /**
     * Bài còn nhận lưu đáp án và nộp không: đang làm và chưa quá hạn chót cộng ân hạn. Báo lỗi theo
     * trạng thái (state-machines.md mục 2).
     */
    void ensureAcceptingWrites(Instant now) {
        ensureInProgress();
        if (Objects.requireNonNull(now, "now").isAfter(deadline.plus(GRACE))) {
            throw new BusinessException(ExaminationErrorCode.ATTEMPT_EXPIRED);
        }
    }

    /** Bài chưa kết thúc; đã kết thúc thì báo lỗi theo trạng thái (state-machines.md mục 2). */
    private void ensureInProgress() {
        switch (status) {
            case SUBMITTED -> throw new BusinessException(ExaminationErrorCode.ATTEMPT_ALREADY_SUBMITTED);
            case EXPIRED -> throw new BusinessException(ExaminationErrorCode.ATTEMPT_EXPIRED);
            case LOCKED -> throw new BusinessException(ExaminationErrorCode.ATTEMPT_LOCKED);
            case IN_PROGRESS -> {
            }
        }
    }

    /**
     * Lưu lựa chọn cho một câu trắc nghiệm: chưa có thì thêm, có rồi thì sửa. Câu có thuộc kỳ thi không, có
     * đúng loại không và lựa chọn có hợp lệ không do service kiểm tra trên bản chụp đề.
     */
    void saveAnswer(Long sessionQuestionId, int selectedOption, Instant now) {
        ensureAcceptingWrites(now);
        Optional<Answer> existing = answerTo(sessionQuestionId);
        if (existing.isPresent()) {
            existing.get().change(selectedOption, now);
        } else {
            answers.add(Answer.choice(sessionQuestionId, selectedOption, now));
        }
    }

    /**
     * Lưu các lựa chọn cho một câu trắc nghiệm nhiều đáp án (ADR-0033). Danh sách rỗng là xóa đáp án: câu thành bỏ
     * trống, dòng đáp án bị xóa ({@code orphanRemoval}). Câu có thuộc kỳ thi không và có đúng loại không do service
     * kiểm tra.
     *
     * @param selectedOptions vị trí gốc trong {@link SessionQuestion}
     * @param optionCount     số lựa chọn của câu, để kiểm tra vị trí
     */
    void saveMultipleAnswer(Long sessionQuestionId, List<Integer> selectedOptions, int optionCount, Instant now) {
        ensureAcceptingWrites(now);
        Optional<Answer> existing = answerTo(sessionQuestionId);
        if (selectedOptions == null || selectedOptions.isEmpty()) {
            existing.ifPresent(answers::remove);
        } else if (existing.isPresent()) {
            existing.get().changeOptions(selectedOptions, optionCount, now);
        } else {
            answers.add(Answer.choices(sessionQuestionId, selectedOptions, optionCount, now));
        }
    }

    /**
     * Lưu đúng sai của 4 ý cho một câu trắc nghiệm đúng sai (ADR-0034). Mảng {@code null} hoặc toàn {@code null} là
     * xóa đáp án: câu thành bỏ trống, dòng đáp án bị xóa ({@code orphanRemoval}). Câu có thuộc kỳ thi không và có
     * đúng loại không do service kiểm tra.
     *
     * @param trueFalse 4 phần tử theo thứ tự ý, {@code null} ở ý chưa trả lời
     */
    void saveTrueFalseAnswer(Long sessionQuestionId, List<Boolean> trueFalse, Instant now) {
        ensureAcceptingWrites(now);
        Optional<Answer> existing = answerTo(sessionQuestionId);
        if (trueFalse == null || trueFalse.stream().allMatch(Objects::isNull)) {
            existing.ifPresent(answers::remove);
        } else if (existing.isPresent()) {
            existing.get().changeTrueFalse(trueFalse, now);
        } else {
            answers.add(Answer.trueFalse(sessionQuestionId, trueFalse, now));
        }
    }

    /**
     * Lưu đáp án gõ cho một câu trả lời ngắn (ADR-0025). Text rỗng hoặc toàn khoảng trắng là xóa đáp án: câu
     * thành bỏ trống, dòng đáp án bị xóa ({@code orphanRemoval}).
     */
    void saveTextAnswer(Long sessionQuestionId, String textAnswer, Instant now) {
        ensureAcceptingWrites(now);
        Optional<Answer> existing = answerTo(sessionQuestionId);
        if (textAnswer == null || textAnswer.isBlank()) {
            existing.ifPresent(answers::remove);
        } else if (existing.isPresent()) {
            existing.get().changeText(textAnswer, now);
        } else {
            answers.add(Answer.text(sessionQuestionId, textAnswer, now));
        }
    }

    /** Học sinh nộp bài: chấm ngay từ các đáp án đã lưu. */
    void submit(Grading grading, Instant now) {
        ensureAcceptingWrites(now);
        finish(AttemptStatus.SUBMITTED, grading, now);
    }

    /**
     * Giáo viên cộng thêm giờ cho bài đang làm, ví dụ học sinh mất mạng thật (ADR-0012). Chỉ cộng được khi
     * chưa quá hạn chót: sau hạn chót trình duyệt đã tự nộp và học sinh không còn ghi được nữa.
     *
     * <p>Hạn chót mới được phép vượt giờ đóng kỳ thi; job chờ bài này hết giờ rồi mới đóng kỳ thi
     * (ADR-0018).
     */
    void extendTime(int minutes, Instant now) {
        if (minutes < 1) {
            throw new IllegalArgumentException("minutes must be positive");
        }
        ensureInProgress();
        if (Objects.requireNonNull(now, "now").isAfter(deadline)) {
            throw new BusinessException(ExaminationErrorCode.ATTEMPT_EXPIRED);
        }
        this.deadline = deadline.plus(Duration.ofMinutes(minutes));
    }

    /**
     * Giáo viên khóa bài vì vi phạm: bài kết thúc ngay ở {@code LOCKED}, chấm từ các đáp án đã lưu
     * (ADR-0012). Khóa được cả bài đã quá hạn chót mà job chưa kịp chốt; khi đó ghi nhận kết thúc lúc hạn
     * chót, để học sinh không có thêm giờ trên giấy.
     */
    void lock(Grading grading, Instant now) {
        ensureInProgress();
        Objects.requireNonNull(now, "now");
        finish(AttemptStatus.LOCKED, grading, now.isBefore(deadline) ? now : deadline);
    }

    /**
     * Job được chốt bài chưa: còn đang làm và đã quá hạn chót cộng ân hạn. Chờ hết ân hạn để job không
     * giành mất lần nộp sát giờ mà {@link #ensureAcceptingWrites} vẫn còn nhận (ADR-0013).
     */
    boolean isOverdue(Instant now) {
        return status == AttemptStatus.IN_PROGRESS && Objects.requireNonNull(now, "now").isAfter(deadline.plus(GRACE));
    }

    /**
     * Chốt bài còn đang làm khi hết giờ hoặc khi kỳ thi đóng; chấm từ các đáp án đã lưu.
     *
     * @param endedAt lúc ghi nhận bài kết thúc: hạn chót, hoặc lúc kỳ thi đóng nếu sớm hơn
     */
    void expire(Grading grading, Instant endedAt) {
        if (status != AttemptStatus.IN_PROGRESS) {
            throw new IllegalStateException("Attempt " + id + " is not in progress");
        }
        finish(AttemptStatus.EXPIRED, grading, endedAt);
    }

    private void finish(AttemptStatus finalStatus, Grading grading, Instant endedAt) {
        Objects.requireNonNull(grading, "grading");
        this.status = finalStatus;
        this.submittedAt = Objects.requireNonNull(endedAt, "endedAt");
        grade(grading);
    }

    /**
     * Chấm lại bài đã kết thúc từ đáp án đã lưu, sau khi giáo viên sửa đáp án hoặc hủy câu (ADR-0027). Trạng
     * thái và lúc kết thúc giữ nguyên. Bài đang làm thì không cần: lúc kết thúc tự chấm theo đáp án mới.
     */
    void regrade(Grading grading) {
        if (!status.isFinished()) {
            throw new IllegalStateException("Attempt " + id + " is still in progress");
        }
        grade(grading);
    }

    private void grade(Grading grading) {
        Objects.requireNonNull(grading, "grading");
        this.correctCount = grading.countCorrect(answers);
        this.score = grading.score(answers);
    }

    Optional<Answer> answerTo(Long sessionQuestionId) {
        return answers.stream().filter(a -> a.getSessionQuestionId().equals(sessionQuestionId)).findFirst();
    }

    int answeredCount() {
        return answers.size();
    }

    Long getId() {
        return id;
    }

    Long getSessionId() {
        return sessionId;
    }

    Long getStudentId() {
        return studentId;
    }

    int getAttemptNumber() {
        return attemptNumber;
    }

    boolean isLatest() {
        return latest;
    }

    AttemptStatus getStatus() {
        return status;
    }

    Instant getStartedAt() {
        return startedAt;
    }

    Instant getDeadline() {
        return deadline;
    }

    Instant getSubmittedAt() {
        return submittedAt;
    }

    Integer getCorrectCount() {
        return correctCount;
    }

    BigDecimal getScore() {
        return score;
    }

    Long getQuestionOrderSeed() {
        return questionOrderSeed;
    }

    Long getOptionOrderSeed() {
        return optionOrderSeed;
    }

    /** Thứ tự hiển thị câu hỏi và lựa chọn riêng của bài làm này. */
    AttemptOrder order() {
        return new AttemptOrder(questionOrderSeed, optionOrderSeed);
    }

    /** Không sửa được từ bên ngoài. */
    List<Answer> getAnswers() {
        return List.copyOf(answers);
    }
}
