package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

/**
 * Đề thi trong bảng {@code design_exam} (database.md mục 4): tiêu đề, thời lượng và danh sách câu
 * theo thứ tự, mỗi câu kèm trọng số điểm; điểm bài quy về thang điểm của kỳ thi khi chấm (ADR-0016, ADR-0034).
 *
 * <p>Danh sách câu là {@code @OneToMany} một chiều tới {@link ExamQuestion}, đủ bốn điều kiện ở
 * README 6.8: nhỏ và có giới hạn ({@link #MAX_QUESTIONS}), câu trong đề không có nghĩa khi đứng
 * riêng, luôn tải và lưu cùng đề, {@code cascade = ALL} và {@code orphanRemoval = true}.
 *
 * <p>Trạng thái theo state-machines.md mục 3: đề đã lưu trữ không sửa được, không dùng cho kỳ thi
 * nào chưa bắt đầu.
 *
 * <p>Entity chỉ kiểm tra luật của chính nó (số câu, câu trùng). Việc câu hỏi có tồn tại, có
 * phải của giáo viên này và chưa lưu trữ hay không cần dữ liệu của Question, nên nằm ở service.
 */
@Entity
@Table(name = "design_exam")
class Exam {

    static final int MAX_TITLE_LENGTH = 200;
    static final int MAX_DURATION_MINUTES = 300;
    static final int MAX_QUESTIONS = 100;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "teacher_id", nullable = false, updatable = false)
    private Long teacherId;

    @Column(nullable = false, length = MAX_TITLE_LENGTH)
    private String title;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes;

    /** Thư mục chứa đề (ADR-0028); chỉ rỗng khi đề đã lưu trữ và thư mục đã bị xóa. */
    @Column(name = "folder_id")
    private Long folderId;

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "exam_id", nullable = false)
    @OrderBy("position")
    private List<ExamQuestion> questions = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "archived_at")
    private Instant archivedAt;

    /** Chỉ dành cho JPA. */
    protected Exam() {
    }

    private Exam(Long teacherId, Instant now) {
        this.teacherId = teacherId;
        this.createdAt = now;
    }

    /**
     * Tạo đề mới trong thư mục {@code folderId}, chưa có câu nào. Đề rỗng hợp lệ lúc soạn; kỳ thi mới
     * cần đề có câu. Thư mục có phải của giáo viên này không do service kiểm tra.
     */
    static Exam create(Long teacherId, Long folderId, String title, int durationMinutes, Instant now) {
        Objects.requireNonNull(teacherId, "teacherId");
        Objects.requireNonNull(now, "now");
        Exam exam = new Exam(teacherId, now);
        exam.folderId = Objects.requireNonNull(folderId, "folderId");
        exam.applyInfo(title, durationMinutes, now);
        return exam;
    }

    /** Chuyển đề sang thư mục khác. */
    void moveTo(Long folderId, Instant now) {
        requireActive();
        this.folderId = Objects.requireNonNull(folderId, "folderId");
        this.updatedAt = Objects.requireNonNull(now, "now");
    }

    /** Sửa tiêu đề và thời lượng. */
    void update(String title, int durationMinutes, Instant now) {
        requireActive();
        applyInfo(title, durationMinutes, Objects.requireNonNull(now, "now"));
    }

    /** Một câu muốn đặt vào đề: ID câu hỏi và trọng số điểm (ADR-0034). */
    record QuestionEntry(Long questionId, int weight) {
    }

    /** Như {@link #replaceQuestions(List, Instant) replaceQuestions} với mọi câu trọng số 1. */
    void replaceQuestionIds(List<Long> questionIds, Instant now) {
        Objects.requireNonNull(questionIds, "questionIds");
        replaceQuestions(questionIds.stream().map(id -> new QuestionEntry(id, 1)).toList(), now);
    }

    /**
     * Đặt danh sách câu của đề thành {@code entries}: thứ tự trong danh sách là thứ tự câu, vị trí
     * đánh từ 1. Danh sách rỗng nghĩa là bỏ hết câu.
     *
     * <p>So với danh sách đang có và chỉ đổi phần khác nhau, để Hibernate chỉ ghi những dòng thay đổi:
     * <ul>
     *   <li>câu không còn trong đề: gỡ khỏi list, {@code orphanRemoval} sinh {@code DELETE};</li>
     *   <li>câu vẫn còn: giữ đúng dòng cũ, chỉ đổi vị trí và trọng số nếu khác, dirty checking sinh
     *       {@code UPDATE};</li>
     *   <li>câu mới: thêm dòng mới, {@code cascade} sinh {@code INSERT}.</li>
     * </ul>
     * Hai câu tạm thời trùng vị trí giữa chừng không sao, vì ràng buộc UNIQUE của bảng chỉ kiểm tra lúc
     * commit ({@code DEFERRABLE INITIALLY DEFERRED}).
     *
     * <p>Luôn sửa trên chính list Hibernate đang theo dõi, không gán list mới và không sắp xếp lại list,
     * để Hibernate không coi cả danh sách là đổi mới. Thứ tự khi đọc do {@link #getQuestions()} sắp.
     */
    void replaceQuestions(List<QuestionEntry> entries, Instant now) {
        requireActive();
        Objects.requireNonNull(now, "now");
        Objects.requireNonNull(entries, "entries");
        entries.forEach(entry -> ExamQuestion.requireValidWeight(Objects.requireNonNull(entry, "entry").weight()));
        List<Long> questionIds = entries.stream().map(QuestionEntry::questionId).toList();
        requireValidQuestionIds(questionIds);

        Set<Long> wanted = Set.copyOf(questionIds);
        questions.removeIf(question -> !wanted.contains(question.getQuestionId()));

        Map<Long, ExamQuestion> kept = new HashMap<>();
        for (ExamQuestion question : questions) {
            kept.put(question.getQuestionId(), question);
        }
        for (int index = 0; index < questionIds.size(); index++) {
            int position = index + 1;
            QuestionEntry entry = entries.get(index);
            ExamQuestion existing = kept.get(entry.questionId());
            if (existing == null) {
                questions.add(new ExamQuestion(position, entry.questionId(), entry.weight()));
            } else {
                existing.moveTo(position);
                existing.changeWeight(entry.weight());
            }
        }
        this.updatedAt = now;
    }

    /** Lưu trữ (xóa mềm). */
    void archive(Instant now) {
        requireActive();
        this.archivedAt = Objects.requireNonNull(now, "now");
    }

    boolean isArchived() {
        return archivedAt != null;
    }

    boolean isOwnedBy(Long teacherId) {
        return this.teacherId.equals(teacherId);
    }

    int questionCount() {
        return questions.size();
    }

    private void applyInfo(String title, int durationMinutes, Instant now) {
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("title must not be blank");
        }
        String trimmedTitle = title.trim();
        if (trimmedTitle.length() > MAX_TITLE_LENGTH) {
            throw new IllegalArgumentException("title must be at most " + MAX_TITLE_LENGTH + " characters");
        }
        if (durationMinutes < 1 || durationMinutes > MAX_DURATION_MINUTES) {
            throw new IllegalArgumentException("durationMinutes must be between 1 and " + MAX_DURATION_MINUTES);
        }
        this.title = trimmedTitle;
        this.durationMinutes = durationMinutes;
        this.updatedAt = now;
    }

    /** Kiểm tra hết trước khi sửa, để danh sách sai không làm thay đổi đề. */
    private static void requireValidQuestionIds(List<Long> questionIds) {
        Objects.requireNonNull(questionIds, "questionIds");
        if (questionIds.size() > MAX_QUESTIONS) {
            throw new IllegalArgumentException("an exam has at most " + MAX_QUESTIONS + " questions");
        }
        Set<Long> seen = new HashSet<>();
        for (Long questionId : questionIds) {
            if (!seen.add(Objects.requireNonNull(questionId, "questionId"))) {
                throw new IllegalArgumentException("question " + questionId + " appears more than once");
            }
        }
    }

    private void requireActive() {
        if (isArchived()) {
            throw new IllegalStateException("Exam " + id + " is archived");
        }
    }

    Long getId() {
        return id;
    }

    Long getTeacherId() {
        return teacherId;
    }

    String getTitle() {
        return title;
    }

    Long getFolderId() {
        return folderId;
    }

    int getDurationMinutes() {
        return durationMinutes;
    }

    /**
     * Danh sách theo thứ tự câu, không sửa được từ bên ngoài. Sắp theo vị trí ở đây vì sau
     * {@link #replaceQuestions} thứ tự trong list có thể khác vị trí cho tới lần tải lại.
     */
    List<ExamQuestion> getQuestions() {
        return questions.stream().sorted(Comparator.comparingInt(ExamQuestion::getPosition)).toList();
    }

    Instant getCreatedAt() {
        return createdAt;
    }

    Instant getUpdatedAt() {
        return updatedAt;
    }

    Instant getArchivedAt() {
        return archivedAt;
    }
}
