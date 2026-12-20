package vn.exampractice.examdesign.internal;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.examdesign.dto.QuestionType;
import vn.exampractice.shared.error.BusinessException;

/**
 * Bốc câu tự động theo ma trận khi soạn đề (ADR-0035). Chỉ đọc: trả về câu đã bốc để giao diện thêm vào đề đang
 * soạn, giáo viên lưu đề bằng API ghép đề như bình thường.
 */
@Service
class AutoPickService {

    private static final Map<QuestionType, String> TYPE_LABELS = Map.of(
            QuestionType.SINGLE_CHOICE, "trắc nghiệm",
            QuestionType.MULTIPLE_CHOICE, "nhiều đáp án",
            QuestionType.TRUE_FALSE, "đúng sai",
            QuestionType.SHORT_ANSWER, "trả lời ngắn");

    private final ExamRepository examRepository;
    private final QuestionRepository questionRepository;
    private final SubjectService subjectService;
    private final Random random = new Random();

    AutoPickService(ExamRepository examRepository, QuestionRepository questionRepository,
                    SubjectService subjectService) {
        this.examRepository = examRepository;
        this.questionRepository = questionRepository;
        this.subjectService = subjectService;
    }

    /**
     * Mỗi quy tắc lấy ID mọi câu khớp, bỏ câu bị loại và câu quy tắc trước đã bốc, xáo rồi lấy đủ số câu. Có quy
     * tắc thiếu câu thì báo {@code AUTO_PICK_NOT_ENOUGH} kèm số cần và số có của từng quy tắc thiếu, không bốc gì.
     *
     * @return câu đã bốc, theo thứ tự quy tắc
     */
    @Transactional(readOnly = true)
    List<QuestionResponse> pick(Long teacherId, Long examId, AutoPickRequest request) {
        examRepository.findByIdAndTeacherIdAndArchivedAtIsNull(examId, teacherId)
                .orElseThrow(() -> new BusinessException(ExamDesignErrorCode.EXAM_NOT_FOUND));
        Set<Long> taken = new HashSet<>(request.excludeQuestionIds() == null ? List.of() : request.excludeQuestionIds());
        List<Long> picked = new ArrayList<>();
        List<String> shortages = new ArrayList<>();
        for (AutoPickRequest.Rule rule : request.rules()) {
            Topic topic = subjectService.findOwnedTopic(teacherId, rule.topicId());
            List<Long> candidates = new ArrayList<>(questionRepository.findPickableIds(
                    teacherId, topic.getId(), rule.difficulty(), rule.type()));
            candidates.removeIf(taken::contains);
            if (candidates.size() < rule.count()) {
                shortages.add(describe(topic, rule) + ": cần " + rule.count() + ", chỉ có " + candidates.size());
                continue;
            }
            Collections.shuffle(candidates, random);
            List<Long> chosen = candidates.subList(0, rule.count());
            picked.addAll(chosen);
            taken.addAll(chosen);
        }
        if (!shortages.isEmpty()) {
            throw new BusinessException(ExamDesignErrorCode.AUTO_PICK_NOT_ENOUGH,
                    "Không đủ câu: " + String.join("; ", shortages));
        }
        Map<Long, Question> byId = questionRepository.findAllById(picked).stream()
                .collect(Collectors.toMap(Question::getId, Function.identity()));
        return picked.stream().map(byId::get).map(QuestionResponse::from).toList();
    }

    /** Ví dụ "Số hữu tỉ, Vận dụng, trắc nghiệm". */
    private static String describe(Topic topic, AutoPickRequest.Rule rule) {
        List<String> parts = new ArrayList<>();
        parts.add(topic.getName());
        if (rule.difficulty() != null) {
            parts.add(rule.difficulty().label());
        }
        if (rule.type() != null) {
            parts.add(TYPE_LABELS.get(rule.type()));
        }
        return String.join(", ", parts);
    }
}
