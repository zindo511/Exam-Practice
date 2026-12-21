package vn.exampractice.examination.internal;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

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
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import vn.exampractice.shared.error.BusinessException;

/**
 * Kỳ thi trong bảng {@code exam_session} (database.md mục 5), vòng đời theo state-machines.md mục 1:
 * {@code SCHEDULED → OPEN → CLOSED}, hoặc {@code SCHEDULED → CANCELLED}. Kỳ thi chưa từng mở không bao
 * giờ thành {@code CLOSED}.
 *
 * <p>Mỗi thao tác là một hàm hành vi kiểm tra trạng thái trước khi đổi; sai trạng thái báo
 * {@code INVALID_SESSION_STATE} (409).
 *
 * <p>{@code examId} và {@code teacherId} chỉ lưu số, không có foreign key xuyên module (ADR-0007).
 * Khi mở, kỳ thi chụp bản sao các câu hỏi ({@link SessionQuestion}, {@code @OneToMany} theo README
 * 6.8) và thời lượng (ADR-0003); từ đó không cần {@code examId} nữa.
 *
 * <p>{@code @Version} phát hiện giáo viên và job cùng mở hoặc đóng một kỳ thi.
 */
@Entity
@Table(name = "exam_session")
class ExamSession {

    static final int ACCESS_CODE_LENGTH = 6;
    static final int MAX_TITLE_LENGTH = 200;
    static final int MIN_MAX_SCORE = 1;
    static final int MAX_MAX_SCORE = 100;
    static final int DEFAULT_MAX_SCORE = 10;
    /** Giá trị của {@code maxAttempts} nghĩa là không giới hạn số lần làm bài (ADR-0026). */
    static final int UNLIMITED_ATTEMPTS = 0;
    static final int MAX_ATTEMPTS_LIMIT = 100;
    static final int DEFAULT_MAX_ATTEMPTS = 1;

    /**
     * Một câu trong snapshot đề, đã chuyển từ DTO của examdesign sang kiểu của examination. Phân loại
     * ({@code topicId}, {@code topicName}, {@code subjectName}, {@code difficulty}, ADR-0035) rỗng nếu câu chưa phân
     * loại. {@code optionImageKeys} (ADR-0036) dài bằng {@code options}, rỗng nếu không lựa chọn nào có hình.
     */
    record SnapshotQuestion(int position, Long sourceQuestionId, QuestionType type, String content,
                            List<String> options, Integer correctOption, List<String> acceptedAnswers,
                            String imageKey, String explanation, List<Integer> correctOptions,
                            List<Boolean> correctFlags, int weight, Long topicId, String topicName,
                            String subjectName, Difficulty difficulty, List<String> optionImageKeys) {

        /** Câu không có hình ở lựa chọn. */
        SnapshotQuestion(int position, Long sourceQuestionId, QuestionType type, String content,
                         List<String> options, Integer correctOption, List<String> acceptedAnswers,
                         String imageKey, String explanation, List<Integer> correctOptions,
                         List<Boolean> correctFlags, int weight, Long topicId, String topicName,
                         String subjectName, Difficulty difficulty) {
            this(position, sourceQuestionId, type, content, options, correctOption, acceptedAnswers, imageKey,
                    explanation, correctOptions, correctFlags, weight, topicId, topicName, subjectName, difficulty,
                    null);
        }

        /** Câu chưa phân loại. */
        SnapshotQuestion(int position, Long sourceQuestionId, QuestionType type, String content,
                         List<String> options, Integer correctOption, List<String> acceptedAnswers,
                         String imageKey, String explanation, List<Integer> correctOptions,
                         List<Boolean> correctFlags, int weight) {
            this(position, sourceQuestionId, type, content, options, correctOption, acceptedAnswers, imageKey,
                    explanation, correctOptions, correctFlags, weight, null, null, null, null);
        }

        /** Câu không phải đúng sai, trọng số 1. */
        SnapshotQuestion(int position, Long sourceQuestionId, QuestionType type, String content,
                         List<String> options, Integer correctOption, List<String> acceptedAnswers,
                         String imageKey, String explanation, List<Integer> correctOptions) {
            this(position, sourceQuestionId, type, content, options, correctOption, acceptedAnswers, imageKey,
                    explanation, correctOptions, null, 1);
        }

        SnapshotQuestion(int position, Long sourceQuestionId, QuestionType type, String content,
                         List<String> options, Integer correctOption, List<String> acceptedAnswers,
                         String imageKey, String explanation) {
            this(position, sourceQuestionId, type, content, options, correctOption, acceptedAnswers, imageKey,
                    explanation, null);
        }

        SnapshotQuestion(int position, Long sourceQuestionId, QuestionType type, String content,
                         List<String> options, Integer correctOption, List<String> acceptedAnswers,
                         String imageKey) {
            this(position, sourceQuestionId, type, content, options, correctOption, acceptedAnswers, imageKey, null);
        }
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "exam_id", nullable = false, updatable = false)
    private Long examId;

    @Column(name = "teacher_id", nullable = false, updatable = false)
    private Long teacherId;

    /** Sao chép từ tiêu đề đề lúc tạo kỳ thi. */
    @Column(nullable = false, length = MAX_TITLE_LENGTH)
    private String title;

    /** Cột {@code CHAR(6)}; {@code @JdbcTypeCode} để Hibernate không coi là VARCHAR khi kiểm tra schema. */
    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "access_code", nullable = false, unique = true, length = ACCESS_CODE_LENGTH)
    private String accessCode;

    /** Ai vào được kỳ thi (ADR-0037); chọn lúc tạo, không đổi được. */
    @Enumerated(EnumType.STRING)
    @Column(name = "access_mode", nullable = false, updatable = false, length = 20)
    private AccessMode accessMode;

    @Column(name = "join_open", nullable = false)
    private boolean joinOpen;

    @Column(name = "start_at", nullable = false)
    private Instant startAt;

    @Column(name = "end_at", nullable = false)
    private Instant endAt;

    /** Chụp từ đề lúc mở; rỗng trước đó. */
    @Column(name = "duration_minutes")
    private Integer durationMinutes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private SessionStatus status;

    /** Học sinh được xem gì sau khi bài kết thúc; đổi được bất cứ lúc nào. */
    @Enumerated(EnumType.STRING)
    @Column(name = "result_visibility", nullable = false, length = 20)
    private ResultVisibility resultVisibility;

    /**
     * Có giám sát không (ADR-0022): có thì giao diện bật toàn màn hình và proctoring ghi rời tab, thoát toàn
     * màn hình. Đổi được bất cứ lúc nào.
     */
    @Column(nullable = false)
    private boolean proctored;

    /** Có đảo thứ tự câu hỏi cho từng bài làm không. Đổi được ở mọi trạng thái; chỉ áp dụng cho lượt mới. */
    @Column(name = "shuffle_questions", nullable = false)
    private boolean shuffleQuestions;

    /**
     * Có đảo thứ tự lựa chọn của câu trắc nghiệm cho từng bài làm không (không áp dụng cho câu trả lời ngắn).
     * Đổi được ở mọi trạng thái; chỉ áp dụng cho lượt mới.
     */
    @Column(name = "shuffle_options", nullable = false)
    private boolean shuffleOptions;

    /**
     * Số lần mỗi học sinh được làm bài, từ 1 tới {@value #MAX_ATTEMPTS_LIMIT}; {@value #UNLIMITED_ATTEMPTS} là
     * không giới hạn (ADR-0026). Đổi được bất cứ lúc nào.
     */
    @Column(name = "max_attempts", nullable = false)
    private int maxAttempts;

    /** Thang điểm: điểm bài quy về thang này ({@link Grading}, ADR-0016, ADR-0034). Cố định từ lúc tạo. */
    @Column(name = "max_score", nullable = false, updatable = false)
    private int maxScore;

    @Column(name = "opened_at")
    private Instant openedAt;

    @Column(name = "closed_at")
    private Instant closedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Version
    @Column(nullable = false)
    private long version;

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "session_id", nullable = false)
    @OrderBy("position")
    private List<SessionQuestion> questions = new ArrayList<>();

    /** Chỉ dành cho JPA. */
    protected ExamSession() {
    }

    private ExamSession(Long teacherId, Long examId, Instant now) {
        this.teacherId = teacherId;
        this.examId = examId;
        this.createdAt = now;
    }

    /** Kỳ thi vào bằng mã ({@link AccessMode#CODE}). */
    static ExamSession schedule(Long teacherId, Long examId, String title, Instant startAt, Instant endAt,
                                ResultVisibility resultVisibility, boolean proctored, int maxScore,
                                String accessCode, Instant now) {
        return schedule(teacherId, examId, title, startAt, endAt, resultVisibility, proctored, maxScore,
                accessCode, AccessMode.CODE, now);
    }

    /**
     * Lên lịch kỳ thi mới ở trạng thái {@code SCHEDULED}, cho phép tham gia ngay. Việc đề có dùng
     * được không do service hỏi {@code ExamDesignApi} trước khi gọi hàm này.
     *
     * @param title    tiêu đề đề tại thời điểm tạo
     * @param proctored có giám sát không (ADR-0022)
     * @param maxScore  thang điểm, từ {@value #MIN_MAX_SCORE} tới {@value #MAX_MAX_SCORE}
     */
    static ExamSession schedule(Long teacherId, Long examId, String title, Instant startAt, Instant endAt,
                                ResultVisibility resultVisibility, boolean proctored, int maxScore,
                                String accessCode, AccessMode accessMode, Instant now) {
        Objects.requireNonNull(teacherId, "teacherId");
        Objects.requireNonNull(examId, "examId");
        Objects.requireNonNull(now, "now");
        Objects.requireNonNull(startAt, "startAt");
        Objects.requireNonNull(endAt, "endAt");
        if (!startAt.isBefore(endAt)) {
            throw new IllegalArgumentException("startAt must be before endAt");
        }
        if (!now.isBefore(endAt)) {
            throw new IllegalArgumentException("endAt must be in the future");
        }
        if (title == null || title.isBlank() || title.length() > MAX_TITLE_LENGTH) {
            throw new IllegalArgumentException("title must not be blank and at most " + MAX_TITLE_LENGTH + " characters");
        }
        if (maxScore < MIN_MAX_SCORE || maxScore > MAX_MAX_SCORE) {
            throw new IllegalArgumentException("maxScore must be between " + MIN_MAX_SCORE + " and " + MAX_MAX_SCORE);
        }
        ExamSession session = new ExamSession(teacherId, examId, now);
        session.resultVisibility = Objects.requireNonNull(resultVisibility, "resultVisibility");
        session.proctored = proctored;
        session.maxAttempts = DEFAULT_MAX_ATTEMPTS;
        session.maxScore = maxScore;
        session.title = title;
        session.startAt = startAt;
        session.endAt = endAt;
        session.accessCode = requireValidCode(accessCode);
        session.accessMode = Objects.requireNonNull(accessMode, "accessMode");
        session.joinOpen = true;
        session.status = SessionStatus.SCHEDULED;
        return session;
    }

    /**
     * Kiểm tra mở được không, trước khi service lấy snapshot đề. Tách riêng để kỳ thi sai trạng thái
     * báo {@code INVALID_SESSION_STATE} chứ không báo lỗi của đề.
     */
    void ensureCanOpen(Instant now) {
        requireStatus(Set.of(SessionStatus.SCHEDULED), "mở");
        if (!Objects.requireNonNull(now, "now").isBefore(endAt)) {
            throw invalidState("Kỳ thi đã quá giờ đóng, không mở được nữa");
        }
    }

    /**
     * Mở kỳ thi: chụp câu hỏi và thời lượng (ADR-0003). Giáo viên được mở sớm trước {@code startAt};
     * chỉ cần chưa quá {@code endAt}.
     */
    void open(List<SnapshotQuestion> snapshot, int durationMinutes, Instant now) {
        ensureCanOpen(now);
        Objects.requireNonNull(snapshot, "snapshot");
        if (snapshot.isEmpty()) {
            throw new IllegalArgumentException("snapshot must not be empty");
        }
        if (durationMinutes < 1) {
            throw new IllegalArgumentException("durationMinutes must be positive");
        }
        List<SessionQuestion> copied = snapshot.stream().map(SessionQuestion::new).toList();
        questions.addAll(copied);
        this.durationMinutes = durationMinutes;
        this.status = SessionStatus.OPEN;
        this.openedAt = now;
    }

    /** Kết thúc kỳ thi đang mở; không nhận tham gia nữa. */
    void close(Instant now) {
        requireStatus(Set.of(SessionStatus.OPEN), "kết thúc");
        this.status = SessionStatus.CLOSED;
        this.joinOpen = false;
        this.closedAt = Objects.requireNonNull(now, "now");
    }

    /**
     * Hủy kỳ thi chưa mở; mã tham gia hết hiệu lực. Giáo viên hủy, hoặc job hủy khi tới giờ mở mà đề
     * không còn dùng được, hay khi quá giờ đóng mà kỳ thi chưa từng mở (state-machines.md mục 1).
     */
    void cancel() {
        requireStatus(Set.of(SessionStatus.SCHEDULED), "hủy");
        this.status = SessionStatus.CANCELLED;
        this.joinOpen = false;
    }

    void lockJoin() {
        requireStatus(Set.of(SessionStatus.SCHEDULED, SessionStatus.OPEN), "khóa tham gia");
        this.joinOpen = false;
    }

    /** Chỉ kỳ thi giao cho lớp và chưa kết thúc mới đổi được danh sách lớp. */
    void ensureCanChangeClasses() {
        requireStatus(Set.of(SessionStatus.SCHEDULED, SessionStatus.OPEN), "đổi lớp của");
        if (accessMode != AccessMode.CLASS) {
            throw invalidState("Kỳ thi vào bằng mã, không giao cho lớp");
        }
    }

    void unlockJoin() {
        requireStatus(Set.of(SessionStatus.SCHEDULED, SessionStatus.OPEN), "mở lại tham gia");
        this.joinOpen = true;
    }

    /**
     * Đổi những gì học sinh được xem sau khi bài kết thúc. Được đổi ở mọi trạng thái, kể cả sau khi
     * kỳ thi đóng, để giáo viên công bố điểm sau khi xem xét.
     */
    void changeResultVisibility(ResultVisibility visibility) {
        this.resultVisibility = Objects.requireNonNull(visibility, "visibility");
    }

    /**
     * Bật hoặc tắt giám sát (ADR-0022). Được đổi ở mọi trạng thái, kể cả khi học sinh đang làm bài: màn làm
     * bài đọc lại cờ này mỗi lần tải lại bài làm, và proctoring đọc nó mỗi khi nhận sự kiện.
     */
    void changeProctored(boolean proctored) {
        this.proctored = proctored;
    }

    /**
     * Bật hoặc tắt đảo câu hỏi và đảo lựa chọn câu trắc nghiệm. Đổi được ở mọi trạng thái; mỗi bài làm lưu
     * seed riêng lúc bắt đầu nên chỉ áp dụng cho các lượt bắt đầu sau đó, không xáo trộn bài đang làm hay đã nộp.
     */
    void changeShuffle(boolean shuffleQuestions, boolean shuffleOptions) {
        this.shuffleQuestions = shuffleQuestions;
        this.shuffleOptions = shuffleOptions;
    }

    /**
     * Đổi số lần mỗi học sinh được làm bài (ADR-0026). Được đổi ở mọi trạng thái; giảm xuống dưới số lần học
     * sinh đã làm thì học sinh đó chỉ không bắt đầu thêm được, các lần đã làm vẫn giữ nguyên.
     *
     * @param maxAttempts từ 1 tới {@value #MAX_ATTEMPTS_LIMIT}, hoặc {@value #UNLIMITED_ATTEMPTS} là không giới hạn
     */
    void changeMaxAttempts(int maxAttempts) {
        if (maxAttempts < UNLIMITED_ATTEMPTS || maxAttempts > MAX_ATTEMPTS_LIMIT) {
            throw new IllegalArgumentException("maxAttempts must be between 0 and " + MAX_ATTEMPTS_LIMIT);
        }
        this.maxAttempts = maxAttempts;
    }

    /** Học sinh đã làm {@code used} lần thì còn được bắt đầu thêm lần nữa không. */
    boolean allowsAnotherAttempt(int used) {
        return maxAttempts == UNLIMITED_ATTEMPTS || used < maxAttempts;
    }

    /** Job cần mở kỳ thi chưa: đang chờ, đã tới giờ mở và chưa tới giờ đóng. */
    boolean isDueToOpen(Instant now) {
        Objects.requireNonNull(now, "now");
        return status == SessionStatus.SCHEDULED && !now.isBefore(startAt) && now.isBefore(endAt);
    }

    /**
     * Job cần xử lý kỳ thi quá giờ đóng chưa: đang mở (để đóng) hoặc chưa từng mở (để hủy), và đã quá
     * giờ đóng cộng ân hạn của bài làm.
     * Bài làm có hạn chót muộn nhất bằng giờ đóng, nên phải chờ hết ân hạn để không chặn lần nộp sát giờ
     * mà bài làm vẫn còn nhận (ADR-0013).
     */
    boolean isDueToClose(Instant now) {
        return (status == SessionStatus.SCHEDULED || status == SessionStatus.OPEN)
                && Objects.requireNonNull(now, "now").isAfter(endAt.plus(Attempt.GRACE));
    }

    boolean isOwnedBy(Long teacherId) {
        return this.teacherId.equals(teacherId);
    }

    /**
     * Học sinh bắt đầu làm bài được không: kỳ thi đang mở và chưa tới giờ đóng. Job có thể chậm vài
     * giây mới chuyển kỳ thi quá giờ sang {@code CLOSED}, nên kiểm tra cả giờ.
     */
    void ensureAcceptsAttempts(Instant now) {
        if (status != SessionStatus.OPEN || !Objects.requireNonNull(now, "now").isBefore(endAt)) {
            throw new BusinessException(ExaminationErrorCode.SESSION_NOT_OPEN);
        }
    }

    /**
     * Câu để giáo viên sửa đáp án hoặc hủy (ADR-0027): chỉ khi kỳ thi đã có bản chụp đề và còn bài để chấm, tức
     * {@code OPEN} hoặc {@code CLOSED}. Kỳ thi {@code SCHEDULED} thì sửa thẳng câu trong ngân hàng.
     */
    SessionQuestion adjustableQuestion(Long sessionQuestionId) {
        requireStatus(Set.of(SessionStatus.OPEN, SessionStatus.CLOSED), "điều chỉnh câu hỏi của");
        return question(sessionQuestionId)
                .orElseThrow(() -> new BusinessException(ExaminationErrorCode.SESSION_QUESTION_NOT_FOUND));
    }

    /** Câu trong bản chụp đề theo ID; rỗng nếu không thuộc kỳ thi này. */
    Optional<SessionQuestion> question(Long sessionQuestionId) {
        return questions.stream().filter(q -> q.getId().equals(sessionQuestionId)).findFirst();
    }

    /** Cách chấm bài của kỳ thi: đáp án đúng, trọng số trong bản chụp đề và thang điểm (ADR-0016, ADR-0034). */
    Grading grading() {
        if (questions.isEmpty()) {
            throw new IllegalStateException("Session " + id + " has not been opened");
        }
        return new Grading(
                questions.stream().collect(Collectors.toMap(SessionQuestion::getId, SessionQuestion::answerKey)),
                questions.stream().collect(Collectors.toMap(SessionQuestion::getId, SessionQuestion::getWeight)),
                maxScore);
    }

    /**
     * Còn nhận học sinh mới nhập mã không: kỳ thi chưa kết thúc ({@code SCHEDULED} hoặc
     * {@code OPEN}) và giáo viên chưa khóa tham gia (state-machines.md mục 1, ADR-0010).
     */
    boolean acceptsJoin() {
        return joinOpen && (status == SessionStatus.SCHEDULED || status == SessionStatus.OPEN);
    }

    private void requireStatus(Set<SessionStatus> allowed, String action) {
        if (!allowed.contains(status)) {
            throw invalidState("Không thể " + action + " kỳ thi đang ở trạng thái " + status);
        }
    }

    private static BusinessException invalidState(String detail) {
        return new BusinessException(ExaminationErrorCode.INVALID_SESSION_STATE, detail);
    }

    private static String requireValidCode(String code) {
        if (code == null || code.length() != ACCESS_CODE_LENGTH) {
            throw new IllegalArgumentException("accessCode must have " + ACCESS_CODE_LENGTH + " characters");
        }
        return code;
    }

    Long getId() {
        return id;
    }

    Long getExamId() {
        return examId;
    }

    Long getTeacherId() {
        return teacherId;
    }

    String getTitle() {
        return title;
    }

    String getAccessCode() {
        return accessCode;
    }

    AccessMode getAccessMode() {
        return accessMode;
    }

    boolean isJoinOpen() {
        return joinOpen;
    }

    Instant getStartAt() {
        return startAt;
    }

    Instant getEndAt() {
        return endAt;
    }

    Integer getDurationMinutes() {
        return durationMinutes;
    }

    SessionStatus getStatus() {
        return status;
    }

    ResultVisibility getResultVisibility() {
        return resultVisibility;
    }

    boolean isProctored() {
        return proctored;
    }

    boolean isShuffleQuestions() {
        return shuffleQuestions;
    }

    boolean isShuffleOptions() {
        return shuffleOptions;
    }

    int getMaxScore() {
        return maxScore;
    }

    /** {@value #UNLIMITED_ATTEMPTS} là không giới hạn. */
    int getMaxAttempts() {
        return maxAttempts;
    }

    Instant getOpenedAt() {
        return openedAt;
    }

    Instant getClosedAt() {
        return closedAt;
    }

    Instant getCreatedAt() {
        return createdAt;
    }

    /** Bản chụp câu hỏi theo thứ tự; rỗng khi chưa mở. Không sửa được từ bên ngoài. */
    List<SessionQuestion> getQuestions() {
        return List.copyOf(questions);
    }
}
