package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.shared.error.BusinessException;

/**
 * Cây môn › chuyên đề của ngân hàng câu hỏi (ADR-0035): xem, tạo, đổi tên, xóa khi rỗng.
 *
 * <p>Mọi hàm nhận {@code teacherId} của người gọi và chỉ thao tác trên cây của người đó. Môn, chuyên đề của
 * người khác báo {@code SUBJECT_NOT_FOUND}, {@code TOPIC_NOT_FOUND}.
 */
@Service
class SubjectService {

    private final SubjectRepository subjectRepository;
    private final TopicRepository topicRepository;
    private final QuestionRepository questionRepository;

    SubjectService(SubjectRepository subjectRepository, TopicRepository topicRepository,
                   QuestionRepository questionRepository) {
        this.subjectRepository = subjectRepository;
        this.topicRepository = topicRepository;
        this.questionRepository = questionRepository;
    }

    /** Mọi môn của giáo viên kèm chuyên đề và số câu của từng chuyên đề, ba truy vấn cho cả cây. */
    @Transactional(readOnly = true)
    List<SubjectResponse> list(Long teacherId) {
        List<Subject> subjects = subjectRepository.findByTeacherIdOrderByNameAsc(teacherId);
        if (subjects.isEmpty()) {
            return List.of();
        }
        Map<Long, Long> counts = questionRepository.countByTopic(teacherId).stream()
                .collect(Collectors.toMap(QuestionRepository.TopicCount::getTopicId,
                        QuestionRepository.TopicCount::getCount));
        Map<Long, List<TopicResponse>> topicsBySubject = topicRepository
                .findBySubjectIdInOrderByNameAsc(subjects.stream().map(Subject::getId).toList()).stream()
                .map(topic -> TopicResponse.from(topic, counts.getOrDefault(topic.getId(), 0L)))
                .collect(Collectors.groupingBy(TopicResponse::subjectId));
        return subjects.stream()
                .map(subject -> SubjectResponse.from(subject, topicsBySubject.getOrDefault(subject.getId(), List.of())))
                .toList();
    }

    @Transactional
    SubjectResponse createSubject(Long teacherId, NameRequest request) {
        String name = Subject.normalizeName(request.name());
        requireFreeSubjectName(teacherId, name, null);
        return SubjectResponse.from(subjectRepository.save(Subject.create(teacherId, name, Instant.now())), List.of());
    }

    @Transactional
    SubjectResponse renameSubject(Long teacherId, Long subjectId, NameRequest request) {
        Subject subject = findOwnedSubject(teacherId, subjectId);
        String name = Subject.normalizeName(request.name());
        requireFreeSubjectName(teacherId, name, subjectId);
        subject.rename(name, Instant.now());
        Map<Long, Long> counts = questionRepository.countByTopic(teacherId).stream()
                .collect(Collectors.toMap(QuestionRepository.TopicCount::getTopicId,
                        QuestionRepository.TopicCount::getCount));
        List<TopicResponse> topics = topicRepository.findBySubjectIdInOrderByNameAsc(List.of(subjectId)).stream()
                .map(topic -> TopicResponse.from(topic, counts.getOrDefault(topic.getId(), 0L)))
                .toList();
        return SubjectResponse.from(subject, topics);
    }

    /** Chỉ xóa môn không còn chuyên đề nào. */
    @Transactional
    void deleteSubject(Long teacherId, Long subjectId) {
        Subject subject = findOwnedSubject(teacherId, subjectId);
        if (topicRepository.existsBySubjectId(subjectId)) {
            throw new BusinessException(ExamDesignErrorCode.SUBJECT_NOT_EMPTY);
        }
        subjectRepository.delete(subject);
    }

    @Transactional
    TopicResponse createTopic(Long teacherId, Long subjectId, NameRequest request) {
        findOwnedSubject(teacherId, subjectId);
        String name = Subject.normalizeName(request.name());
        requireFreeTopicName(subjectId, name, null);
        return TopicResponse.from(topicRepository.save(Topic.create(subjectId, name, Instant.now())), 0);
    }

    @Transactional
    TopicResponse renameTopic(Long teacherId, Long topicId, NameRequest request) {
        Topic topic = findOwnedTopic(teacherId, topicId);
        String name = Subject.normalizeName(request.name());
        requireFreeTopicName(topic.getSubjectId(), name, topicId);
        topic.rename(name, Instant.now());
        return TopicResponse.from(topic, questionRepository.countByTopicIdAndArchivedAtIsNull(topicId));
    }

    /**
     * Chỉ xóa chuyên đề không còn câu chưa lưu trữ. Câu đã lưu trữ trong chuyên đề được bỏ chuyên đề trước khi
     * xóa, như đề đã lưu trữ khi xóa thư mục (ADR-0028).
     */
    @Transactional
    void deleteTopic(Long teacherId, Long topicId) {
        Topic topic = findOwnedTopic(teacherId, topicId);
        if (questionRepository.countByTopicIdAndArchivedAtIsNull(topicId) > 0) {
            throw new BusinessException(ExamDesignErrorCode.TOPIC_NOT_EMPTY);
        }
        questionRepository.detachArchivedFromTopic(topicId);
        topicRepository.delete(topic);
    }

    /** Chuyên đề của giáo viên này; dùng cả khi gán chuyên đề cho câu và khi bốc câu. */
    Topic findOwnedTopic(Long teacherId, Long topicId) {
        return topicRepository.findOwned(topicId, teacherId)
                .orElseThrow(() -> new BusinessException(ExamDesignErrorCode.TOPIC_NOT_FOUND));
    }

    private Subject findOwnedSubject(Long teacherId, Long subjectId) {
        return subjectRepository.findByIdAndTeacherId(subjectId, teacherId)
                .orElseThrow(() -> new BusinessException(ExamDesignErrorCode.SUBJECT_NOT_FOUND));
    }

    private void requireFreeSubjectName(Long teacherId, String name, Long exceptId) {
        boolean taken = subjectRepository.findByTeacherIdOrderByNameAsc(teacherId).stream()
                .anyMatch(other -> !Objects.equals(other.getId(), exceptId) && sameName(other.getName(), name));
        if (taken) {
            throw new BusinessException(ExamDesignErrorCode.SUBJECT_NAME_TAKEN);
        }
    }

    private void requireFreeTopicName(Long subjectId, String name, Long exceptId) {
        boolean taken = topicRepository.findBySubjectId(subjectId).stream()
                .anyMatch(other -> !Objects.equals(other.getId(), exceptId) && sameName(other.getName(), name));
        if (taken) {
            throw new BusinessException(ExamDesignErrorCode.TOPIC_NAME_TAKEN);
        }
    }

    private static boolean sameName(String a, String b) {
        return a.toLowerCase(Locale.ROOT).equals(b.toLowerCase(Locale.ROOT));
    }
}
