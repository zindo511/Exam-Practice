package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.web.PageResponse;

/**
 * Đề thi của giáo viên: tạo, danh sách, xem, sửa thông tin, thay danh sách câu, lưu trữ.
 *
 * <p>Mọi hàm nhận {@code teacherId} của người gọi (ADR-0015) và chỉ thao tác trên đề của người đó.
 * Đề của người khác hoặc đã lưu trữ đều báo {@code EXAM_NOT_FOUND} (404).
 */
@Service
class ExamService {

    /** Thứ tự mặc định khi client không gửi {@code sort}: mới nhất trước. */
    private static final Sort NEWEST_FIRST = Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));

    private final ExamRepository examRepository;
    private final QuestionRepository questionRepository;
    private final ExamFolderService folderService;

    ExamService(ExamRepository examRepository, QuestionRepository questionRepository,
                ExamFolderService folderService) {
        this.examRepository = examRepository;
        this.questionRepository = questionRepository;
        this.folderService = folderService;
    }

    /**
     * Đề mới trong thư mục của giáo viên (ADR-0028). Chưa có câu nào nên chỉ trả thông tin tóm tắt;
     * thêm câu bằng {@link #replaceQuestions}.
     */
    @Transactional
    ExamResponse create(Long teacherId, CreateExamRequest request) {
        Long folderId = folderService.findOwned(teacherId, request.folderId()).getId();
        Exam exam = Exam.create(teacherId, folderId, request.title(), request.durationMinutes(), Instant.now());
        return ExamResponse.from(examRepository.save(exam), 0);
    }

    /** Chuyển đề sang thư mục khác của cùng giáo viên. */
    @Transactional
    ExamResponse move(Long teacherId, Long examId, MoveExamRequest request) {
        Exam exam = findActiveOwned(teacherId, examId);
        Long folderId = folderService.findOwned(teacherId, request.folderId()).getId();
        exam.moveTo(folderId, Instant.now());
        return ExamResponse.from(exam, exam.questionCount());
    }

    /**
     * Một trang đề, kèm số câu của từng đề. Số câu lấy bằng một truy vấn đếm cho cả trang, không tải
     * danh sách câu của từng đề.
     *
     * @param folderId chỉ lấy đề nằm trực tiếp trong thư mục này; rỗng thì lấy mọi đề
     * @param keyword  lọc theo tiêu đề trong <b>mọi thư mục</b> (bỏ qua {@code folderId}); rỗng hoặc
     *                 toàn khoảng trắng thì không lọc
     */
    @Transactional(readOnly = true)
    PageResponse<ExamResponse> list(Long teacherId, Long folderId, String keyword, Pageable pageable) {
        Pageable sorted = pageable.getSort().isSorted()
                ? pageable
                : PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), NEWEST_FIRST);
        Page<Exam> page;
        if (keyword != null && !keyword.isBlank()) {
            page = examRepository.findByTeacherIdAndArchivedAtIsNullAndTitleContainingIgnoreCase(
                    teacherId, keyword.trim(), sorted);
        } else if (folderId != null) {
            page = examRepository.findByTeacherIdAndFolderIdAndArchivedAtIsNull(teacherId, folderId, sorted);
        } else {
            page = examRepository.findByTeacherIdAndArchivedAtIsNull(teacherId, sorted);
        }
        Map<Long, Integer> counts = countQuestions(page.getContent());
        return PageResponse.from(page.map(exam -> ExamResponse.from(exam, counts.getOrDefault(exam.getId(), 0))));
    }

    @Transactional(readOnly = true)
    ExamDetailResponse get(Long teacherId, Long examId) {
        return toDetail(findActiveOwned(teacherId, examId));
    }

    /** Sửa tiêu đề và thời lượng; danh sách câu giữ nguyên nên chỉ trả thông tin tóm tắt. */
    @Transactional
    ExamResponse update(Long teacherId, Long examId, ExamRequest request) {
        Exam exam = findActiveOwned(teacherId, examId);
        exam.update(request.title(), request.durationMinutes(), Instant.now());
        return ExamResponse.from(exam, exam.questionCount());
    }

    /**
     * Thay toàn bộ danh sách câu. Mọi câu phải là câu đang dùng của chính giáo viên này, nếu không
     * báo {@code QUESTION_NOT_AVAILABLE} kèm ID các câu không dùng được. Câu trùng và số câu tối đa
     * đã được kiểm tra ở request, entity kiểm tra lại.
     */
    @Transactional
    ExamDetailResponse replaceQuestions(Long teacherId, Long examId, ExamQuestionsRequest request) {
        Exam exam = findActiveOwned(teacherId, examId);
        List<Long> questionIds = request.questionIds();
        requireAvailable(teacherId, questionIds);
        exam.replaceQuestions(questionIds, Instant.now());
        return toDetail(exam);
    }

    /** Lưu trữ (xóa mềm). Kỳ thi đã lên lịch từ đề này sẽ không mở được (state-machines.md mục 3). */
    @Transactional
    void archive(Long teacherId, Long examId) {
        findActiveOwned(teacherId, examId).archive(Instant.now());
    }

    private Exam findActiveOwned(Long teacherId, Long examId) {
        return examRepository.findByIdAndTeacherIdAndArchivedAtIsNull(examId, teacherId)
                .orElseThrow(() -> new BusinessException(ExamDesignErrorCode.EXAM_NOT_FOUND));
    }

    private void requireAvailable(Long teacherId, List<Long> questionIds) {
        if (questionIds.isEmpty()) {
            return;
        }
        Set<Long> available = new HashSet<>(questionRepository.findActiveIdsOwnedBy(teacherId, questionIds));
        List<Long> unavailable = questionIds.stream().filter(id -> !available.contains(id)).toList();
        if (!unavailable.isEmpty()) {
            throw new BusinessException(ExamDesignErrorCode.QUESTION_NOT_AVAILABLE,
                    "Câu hỏi không tồn tại hoặc không dùng được: " + unavailable);
        }
    }

    /** Lấy nội dung mọi câu của đề bằng một truy vấn, rồi ghép theo thứ tự trong đề. Admin cũng dùng. */
    ExamDetailResponse toDetail(Exam exam) {
        List<Long> ids = exam.getQuestions().stream().map(ExamQuestion::getQuestionId).toList();
        Map<Long, Question> questionsById = ids.isEmpty()
                ? Map.of()
                : questionRepository.findAllById(ids).stream()
                        .collect(Collectors.toMap(Question::getId, Function.identity()));
        return ExamDetailResponse.from(exam, questionsById);
    }

    /** Số câu của từng đề trong trang, một truy vấn đếm. Admin cũng dùng. */
    Map<Long, Integer> countQuestions(List<Exam> exams) {
        if (exams.isEmpty()) {
            return Map.of();
        }
        List<Long> ids = exams.stream().map(Exam::getId).toList();
        return examRepository.countQuestions(ids).stream()
                .collect(Collectors.toMap(ExamRepository.QuestionCount::getExamId,
                        ExamRepository.QuestionCount::getCount));
    }
}
