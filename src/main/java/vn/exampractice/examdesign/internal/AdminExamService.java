package vn.exampractice.examdesign.internal;

import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.identity.IdentityApi;
import vn.exampractice.identity.dto.UserSummary;
import vn.exampractice.shared.error.BusinessException;
import vn.exampractice.shared.web.PageResponse;

/**
 * Admin xem đề của mọi giáo viên, chỉ đọc (ADR-0030). Đề đã lưu trữ không hiện, như với giáo viên. Tên giáo viên
 * lấy qua {@link IdentityApi}, gom ID của cả trang thành một lần gọi.
 */
@Service
@Transactional(readOnly = true)
class AdminExamService {

    private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "createdAt");

    private final ExamRepository examRepository;
    private final QuestionRepository questionRepository;
    private final ExamService examService;
    private final IdentityApi identityApi;

    AdminExamService(ExamRepository examRepository, QuestionRepository questionRepository, ExamService examService,
                     IdentityApi identityApi) {
        this.examRepository = examRepository;
        this.questionRepository = questionRepository;
        this.examService = examService;
        this.identityApi = identityApi;
    }

    /** Mặc định đề mới tạo trước; {@code teacherId} lọc theo giáo viên, {@code keyword} tìm theo tiêu đề. */
    PageResponse<AdminExamResponse> list(Long teacherId, String keyword, Pageable pageable) {
        Pageable sorted = pageable.getSort().isSorted()
                ? pageable
                : PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), NEWEST_FIRST);
        String pattern = keyword == null || keyword.isBlank()
                ? "%"
                : "%" + keyword.trim().toLowerCase(Locale.ROOT) + "%";
        Page<Exam> page = examRepository.searchAll(teacherId, pattern, sorted);
        List<Exam> exams = page.getContent();
        Map<Long, Integer> counts = examService.countQuestions(exams);
        Map<Long, UserSummary> teachers = exams.isEmpty()
                ? Map.of()
                : identityApi.findUsers(exams.stream().map(Exam::getTeacherId).distinct().toList());
        return PageResponse.from(page.map(exam -> AdminExamResponse.from(exam,
                counts.getOrDefault(exam.getId(), 0), nameOf(teachers.get(exam.getTeacherId())))));
    }

    /** Chi tiết đề kèm nội dung các câu, như giáo viên thấy. */
    ExamDetailResponse get(Long examId) {
        Exam exam = examRepository.findByIdAndArchivedAtIsNull(examId)
                .orElseThrow(() -> new BusinessException(ExamDesignErrorCode.EXAM_NOT_FOUND));
        return examService.toDetail(exam);
    }

    ExamDesignStatsResponse stats() {
        return new ExamDesignStatsResponse(examRepository.countByArchivedAtIsNull(),
                questionRepository.countByArchivedAtIsNull());
    }

    private static String nameOf(UserSummary user) {
        return user == null ? null : user.fullName();
    }
}
