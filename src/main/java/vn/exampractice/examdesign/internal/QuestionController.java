package vn.exampractice.examdesign.internal;

import java.net.URI;
import java.util.List;

import jakarta.validation.Valid;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.exampractice.examdesign.dto.Difficulty;
import vn.exampractice.examdesign.dto.QuestionType;
import vn.exampractice.shared.security.AuthenticatedUser;
import vn.exampractice.shared.web.PageResponse;

/**
 * Ngân hàng câu hỏi của giáo viên. Chỉ TEACHER gọi được (SecurityConfig, tiền tố
 * {@code /api/design/**}); quyền theo dữ liệu (chỉ câu của mình) do QuestionService kiểm tra.
 */
@RestController
@RequestMapping("/api/design/questions")
class QuestionController {

    private final QuestionService questionService;

    QuestionController(QuestionService questionService) {
        this.questionService = questionService;
    }

    /** 201 kèm header {@code Location} trỏ tới câu vừa tạo (README 6.4). */
    @PostMapping
    ResponseEntity<QuestionResponse> create(@AuthenticationPrincipal AuthenticatedUser user,
                                            @Valid @RequestBody QuestionRequest request) {
        QuestionResponse created = questionService.create(user.id(), request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    /**
     * Tạo nhiều câu trong một transaction: lưu hết hoặc không lưu câu nào. 201 kèm các câu vừa tạo theo
     * đúng thứ tự gửi lên; không có header {@code Location} vì không có một tài nguyên duy nhất để trỏ tới.
     */
    @PostMapping("/batch")
    @ResponseStatus(HttpStatus.CREATED)
    List<QuestionResponse> createAll(@AuthenticationPrincipal AuthenticatedUser user,
                                     @Valid @RequestBody QuestionBatchRequest request) {
        return questionService.createAll(user.id(), request.questions());
    }

    /**
     * Các câu sắp nhập bị trùng: đã có trong ngân hàng, hoặc lặp lại trong cùng request (cùng nội dung và cùng
     * lựa chọn). Chỉ đánh dấu, không chặn việc tạo. Dùng {@code POST} vì danh sách câu dài, không vừa trên URL.
     */
    @PostMapping("/duplicates")
    List<DuplicateResponse> findDuplicates(@AuthenticationPrincipal AuthenticatedUser user,
                                           @Valid @RequestBody DuplicateCheckRequest request) {
        return questionService.findDuplicates(user.id(), request.questions());
    }

    /**
     * Mặc định mới nhất trước. {@code ?keyword=} lọc theo nội dung, {@code ?type=} theo loại câu,
     * {@code ?unused=true} chỉ lấy câu chưa nằm trong đề nào đang dùng; {@code ?subjectId=}, {@code ?topicId=},
     * {@code ?difficulty=} theo phân loại và {@code ?unclassified=true} chỉ lấy câu chưa phân loại đủ (ADR-0035). Các
     * điều kiện ghép bằng "và".
     */
    @GetMapping
    PageResponse<QuestionResponse> list(@AuthenticationPrincipal AuthenticatedUser user,
                                        @RequestParam(required = false) String keyword,
                                        @RequestParam(required = false) QuestionType type,
                                        @RequestParam(defaultValue = "false") boolean unused,
                                        @RequestParam(required = false) Long subjectId,
                                        @RequestParam(required = false) Long topicId,
                                        @RequestParam(required = false) Difficulty difficulty,
                                        @RequestParam(defaultValue = "false") boolean unclassified,
                                        @ParameterObject Pageable pageable) {
        QuestionFilter filter = new QuestionFilter(keyword, type, unused, subjectId, topicId, difficulty,
                unclassified);
        return questionService.list(user.id(), filter, pageable);
    }

    /** Gán cùng chuyên đề và/hoặc mức độ cho nhiều câu (ADR-0035). */
    @PutMapping("/classification")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void classify(@AuthenticationPrincipal AuthenticatedUser user,
                  @Valid @RequestBody ClassificationRequest request) {
        questionService.classify(user.id(), request);
    }

    @GetMapping("/{id}")
    QuestionResponse get(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return questionService.get(user.id(), id);
    }

    @PutMapping("/{id}")
    QuestionResponse update(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                            @Valid @RequestBody QuestionRequest request) {
        return questionService.update(user.id(), id, request);
    }

    /** Lưu trữ (xóa mềm), không xóa hẳn dòng trong database. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void archive(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        questionService.archive(user.id(), id);
    }
}
