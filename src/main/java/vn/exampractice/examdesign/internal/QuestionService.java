package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.data.core.PropertyPath;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.examdesign.dto.Difficulty;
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
    private final SubjectService subjectService;

    QuestionService(QuestionRepository repository, ExamRepository examRepository, FileStorage storage,
                    SubjectService subjectService) {
        this.repository = repository;
        this.examRepository = examRepository;
        this.storage = storage;
        this.subjectService = subjectService;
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

    /**
     * Đánh dấu câu trùng trước khi nhập nhiều câu; không chặn việc tạo. Hai câu trùng khi cùng nội dung
     * <b>và</b> cùng các lựa chọn, không tính thứ tự lựa chọn (xem {@link #duplicateKey}). Đáp án đúng và ảnh
     * không được so. Câu trả lời ngắn không có lựa chọn nên chỉ so nội dung, và không bao giờ trùng câu trắc
     * nghiệm (câu trắc nghiệm luôn có ít nhất 2 lựa chọn). Câu có lựa chọn chỉ là hình thì không bao giờ báo trùng.
     *
     * <ul>
     *   <li>Trùng câu đang dùng trong ngân hàng của giáo viên: trả kèm câu có sẵn.</li>
     *   <li>Lặp lại một câu đứng trước trong cùng request: trả vị trí câu đó.</li>
     * </ul>
     *
     * <p>Database chỉ lọc theo nội dung (đơn giản, dùng được index); phần so lựa chọn làm trong Java trên số ít
     * câu tìm được, vì so {@code options_json} không tính thứ tự bằng SQL thì phức tạp.
     */
    @Transactional(readOnly = true)
    List<DuplicateResponse> findDuplicates(Long teacherId, List<DuplicateCheckRequest.Item> items) {
        Map<String, Question> bank = new HashMap<>();
        for (Question question : findSameContent(teacherId, items)) {
            bank.putIfAbsent(duplicateKey(question.getContent(), question.getOptions()), question);
        }

        Map<String, Integer> firstSeen = new HashMap<>();
        List<DuplicateResponse> duplicates = new ArrayList<>();
        for (int index = 0; index < items.size(); index++) {
            DuplicateCheckRequest.Item item = items.get(index);
            // Lựa chọn trống chữ là lựa chọn chỉ có hình (ADR-0036): không so được hình nên không coi là trùng.
            if (item.content().isBlank() || item.options().stream().anyMatch(String::isBlank)) {
                continue;
            }
            String key = duplicateKey(item.content(), item.options());
            Question existing = bank.get(key);
            if (existing != null) {
                duplicates.add(new DuplicateResponse(index, QuestionResponse.from(existing), null));
            } else if (firstSeen.containsKey(key)) {
                duplicates.add(new DuplicateResponse(index, null, firstSeen.get(key)));
            } else {
                firstSeen.put(key, index);
            }
        }
        return duplicates;
    }

    /** Câu đang dùng có nội dung trùng (bỏ khoảng trắng hai đầu, không phân biệt hoa thường) với một câu gửi lên. */
    private List<Question> findSameContent(Long teacherId, List<DuplicateCheckRequest.Item> items) {
        List<String> lowerContents = items.stream()
                .map(item -> item.content().trim().toLowerCase(Locale.ROOT))
                .filter(content -> !content.isEmpty())
                .distinct()
                .toList();
        return lowerContents.isEmpty() ? List.of() : repository.findActiveByLowerContent(teacherId, lowerContents);
    }

    /**
     * Khóa so trùng: nội dung và các lựa chọn đã sắp xếp, mỗi phần bỏ khoảng trắng thừa và chuyển chữ thường. Ký
     * tự NUL (mã 0) không có trong text gõ vào, nên dùng để nối mà không ghép nhầm hai phần.
     */
    static String duplicateKey(String content, List<String> options) {
        List<String> parts = new ArrayList<>();
        parts.add(normalize(content));
        options.stream().map(QuestionService::normalize).sorted().forEach(parts::add);
        return String.join("\0", parts);
    }

    private static String normalize(String text) {
        return text.strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    @Transactional(readOnly = true)
    PageResponse<QuestionResponse> list(Long teacherId, QuestionFilter filter, Pageable pageable) {
        Pageable sorted = pageable.getSort().isSorted()
                ? pageable
                : PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), NEWEST_FIRST);
        // Truy vấn viết tay (@Query) không tự kiểm tra field sắp xếp; kiểm tra trước để field lạ báo
        // PropertyReferenceException (400 MALFORMED_REQUEST) thay vì lỗi Hibernate (500).
        sorted.getSort().forEach(order -> PropertyPath.from(order.getProperty(), Question.class));
        var page = repository.search(teacherId, containsPattern(filter.keyword()), filter.type(), filter.unused(),
                filter.subjectId(), filter.topicId(), filter.difficulty(), filter.unclassified(), sorted);
        return PageResponse.from(page.map(QuestionResponse::from));
    }

    /**
     * Mẫu {@code LIKE} "chứa {@code keyword}" cho {@link QuestionRepository#search}: thoát {@code !}, {@code %},
     * {@code _} bằng {@code !} để tìm đúng ký tự đó. Ví dụ {@code "50%"} thành {@code "%50!%%"}.
     */
    static String containsPattern(String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return "%";
        }
        String escaped = keyword.strip().replace("!", "!!").replace("%", "!%").replace("_", "!_");
        return "%" + escaped + "%";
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
        List<String> optionImages = requireOptionImages(request.effectiveOptionImageKeys());
        Instant now = Instant.now();
        if (request.isShortAnswer()) {
            question.updateShortAnswer(request.content(), request.acceptedAnswers(), now);
        } else if (request.isMultipleChoice()) {
            question.updateMultipleChoice(request.content(), request.options(), optionImages,
                    request.correctOptions(), now);
        } else if (request.isTrueFalse()) {
            question.updateTrueFalse(request.content(), request.options(), optionImages, request.correctFlags(), now);
        } else {
            question.update(request.content(), request.options(), optionImages, request.correctOption(), now);
        }
        question.changeImage(imageKey, now);
        question.changeExplanation(request.explanation(), now);
        question.classify(requireTopic(teacherId, request.topicId()), request.difficulty(), now);
        return QuestionResponse.from(question);
    }

    /**
     * Gán cùng chuyên đề và/hoặc mức độ cho nhiều câu (ADR-0035); trường rỗng giữ nguyên giá trị của từng câu. Có câu
     * không phải câu đang dùng của giáo viên thì báo {@code QUESTION_NOT_FOUND} và không đổi câu nào.
     */
    @Transactional
    void classify(Long teacherId, ClassificationRequest request) {
        Long topicId = requireTopic(teacherId, request.topicId());
        LinkedHashSet<Long> ids = new LinkedHashSet<>(request.questionIds());
        List<Question> questions = repository.findActiveOwned(teacherId, ids);
        if (questions.size() != ids.size()) {
            throw new BusinessException(ExamDesignErrorCode.QUESTION_NOT_FOUND);
        }
        Instant now = Instant.now();
        for (Question question : questions) {
            Long newTopic = topicId != null ? topicId : question.getTopicId();
            Difficulty newDifficulty = request.difficulty() != null ? request.difficulty() : question.getDifficulty();
            question.classify(newTopic, newDifficulty, now);
        }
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
        List<String> optionImages = requireOptionImages(request.effectiveOptionImageKeys());
        Question question;
        if (request.isShortAnswer()) {
            question = Question.createShortAnswer(teacherId, request.content(), request.acceptedAnswers(), now);
        } else if (request.isMultipleChoice()) {
            question = Question.createMultipleChoice(teacherId, request.content(), request.options(), optionImages,
                    request.correctOptions(), now);
        } else if (request.isTrueFalse()) {
            question = Question.createTrueFalse(teacherId, request.content(), request.options(), optionImages,
                    request.correctFlags(), now);
        } else {
            question = Question.create(teacherId, request.content(), request.options(), optionImages,
                    request.correctOption(), now);
        }
        question.changeImage(imageKey, now);
        question.changeExplanation(request.explanation(), now);
        question.classify(requireTopic(teacherId, request.topicId()), request.difficulty(), now);
        return question;
    }

    /** Chuyên đề phải là của giáo viên này; rỗng là câu chưa có chuyên đề. */
    private Long requireTopic(Long teacherId, Long topicId) {
        return topicId == null ? null : subjectService.findOwnedTopic(teacherId, topicId).getId();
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

    /**
     * Kiểm tra từng key ảnh của lựa chọn như {@link #requireImage} (ADR-0036). Phần tử rỗng là lựa chọn không có hình.
     *
     * @return các key giữ nguyên thứ tự, phần tử rỗng thành {@code null}; {@code null} nếu không gửi
     */
    private List<String> requireOptionImages(List<String> imageKeys) {
        if (imageKeys == null) {
            return null;
        }
        List<String> checked = new ArrayList<>(imageKeys.size());
        for (String key : imageKeys) {
            checked.add(requireImage(key));
        }
        return checked;
    }

    private Question findActiveOwned(Long teacherId, Long questionId) {
        return repository.findByIdAndTeacherIdAndArchivedAtIsNull(questionId, teacherId)
                .orElseThrow(() -> new BusinessException(ExamDesignErrorCode.QUESTION_NOT_FOUND));
    }
}
