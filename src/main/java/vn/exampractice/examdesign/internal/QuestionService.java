package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.storage.FileKey;
import vn.exampractice.shared.storage.FileStorage;
import vn.exampractice.shared.web.PageResponse;

/**
 * Ngân hàng câu hỏi của giáo viên: tạo, danh sách, xem, sửa, lưu trữ.
 *
 * <p>Mọi hàm nhận {@code teacherId} của người gọi (ADR-0015) và chỉ thao tác trên câu hỏi của
 * người đó. Câu của người khác hoặc đã lưu trữ đều báo {@code QUESTION_NOT_FOUND} (404).
 */
@Service
class QuestionService {

    /** Thứ tự mặc định khi client không gửi {@code sort}: mới nhất trước. */
    private static final Sort NEWEST_FIRST = Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));

    private final QuestionRepository repository;
    private final ExamRepository examRepository;
    private final FileStorage storage;

    QuestionService(QuestionRepository repository, ExamRepository examRepository, FileStorage storage) {
        this.repository = repository;
        this.examRepository = examRepository;
        this.storage = storage;
    }

    @Transactional
    QuestionResponse create(Long teacherId, QuestionRequest request) {
        return QuestionResponse.from(repository.save(newQuestion(teacherId, request, Instant.now())));
    }

    /**
     * Tạo nhiều câu cùng lúc, trả về theo đúng thứ tự gửi lên. Tạo đủ entity trước rồi mới lưu, nên một
     * câu sai làm cả lần nhập dừng trước khi ghi; lỗi lúc ghi thì transaction rollback hết.
     */
    @Transactional
    List<QuestionResponse> createAll(Long teacherId, List<QuestionRequest> requests) {
        Instant now = Instant.now();
        List<Question> questions = requests.stream()
                .map(request -> newQuestion(teacherId, request, now))
                .toList();
        return repository.saveAll(questions).stream().map(QuestionResponse::from).toList();
    }

    /** @param keyword lọc theo nội dung; rỗng hoặc toàn khoảng trắng thì không lọc */
    @Transactional(readOnly = true)
    PageResponse<QuestionResponse> list(Long teacherId, String keyword, Pageable pageable) {
        Pageable sorted = pageable.getSort().isSorted()
                ? pageable
                : PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), NEWEST_FIRST);
        var page = (keyword == null || keyword.isBlank())
                ? repository.findByTeacherIdAndArchivedAtIsNull(teacherId, sorted)
                : repository.findByTeacherIdAndArchivedAtIsNullAndContentContainingIgnoreCase(
                        teacherId, keyword.trim(), sorted);
        return PageResponse.from(page.map(QuestionResponse::from));
    }

    @Transactional(readOnly = true)
    QuestionResponse get(Long teacherId, Long questionId) {
        return QuestionResponse.from(findActiveOwned(teacherId, questionId));
    }

    /** Không cần gọi save: entity đang được theo dõi, Hibernate tự sinh UPDATE khi commit. */
    @Transactional
    QuestionResponse update(Long teacherId, Long questionId, QuestionRequest request) {
        Question question = findActiveOwned(teacherId, questionId);
        String imageKey = requireImage(request.imageKey());
        Instant now = Instant.now();
        question.update(request.content(), request.options(), request.correctOption(), now);
        question.changeImage(imageKey, now);
        return QuestionResponse.from(question);
    }

    /**
     * Lưu trữ (xóa mềm). Câu đang nằm trong một đề chưa lưu trữ thì báo {@code QUESTION_IN_USE},
     * kèm tên các đề đó để giáo viên bỏ câu khỏi đề trước (state-machines.md mục 3). Đề đã lưu trữ
     * không tính, vì không còn dùng cho kỳ thi nào chưa bắt đầu.
     */
    @Transactional
    void archive(Long teacherId, Long questionId) {
        Question question = findActiveOwned(teacherId, questionId);
        List<String> examTitles = examRepository.findActiveExamTitlesContaining(questionId);
        if (!examTitles.isEmpty()) {
            throw new BusinessException(ExamDesignErrorCode.QUESTION_IN_USE,
                    "Câu hỏi đang nằm trong đề: " + String.join(", ", examTitles));
        }
        question.archive(Instant.now());
    }

    private Question newQuestion(Long teacherId, QuestionRequest request, Instant now) {
        String imageKey = requireImage(request.imageKey());
        Question question = Question.create(teacherId, request.content(), request.options(),
                request.correctOption(), now);
        question.changeImage(imageKey, now);
        return question;
    }

    /**
     * Key ảnh phải đúng dạng và file đã được tải lên. Không kiểm tra ai tải: key không đoán được, có key
     * là đã thấy ảnh rồi (ADR-0023).
     *
     * @return key giữ nguyên, hoặc {@code null} nếu câu không có ảnh
     */
    private String requireImage(String imageKey) {
        if (imageKey == null || imageKey.isBlank()) {
            return null;
        }
        FileKey key = FileKey.parse(imageKey)
                .filter(storage::exists)
                .orElseThrow(() -> new BusinessException(ExamDesignErrorCode.IMAGE_NOT_FOUND));
        return key.value();
    }

    private Question findActiveOwned(Long teacherId, Long questionId) {
        return repository.findByIdAndTeacherIdAndArchivedAtIsNull(questionId, teacherId)
                .orElseThrow(() -> new BusinessException(ExamDesignErrorCode.QUESTION_NOT_FOUND));
    }
}
