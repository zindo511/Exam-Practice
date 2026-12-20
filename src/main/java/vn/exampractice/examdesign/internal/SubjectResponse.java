package vn.exampractice.examdesign.internal;

import java.util.List;

/**
 * Một môn kèm các chuyên đề của nó, theo tên (ADR-0035).
 *
 * @param topics không sửa được
 */
record SubjectResponse(Long id, String name, List<TopicResponse> topics) {

    SubjectResponse {
        topics = List.copyOf(topics);
    }

    static SubjectResponse from(Subject subject, List<TopicResponse> topics) {
        return new SubjectResponse(subject.getId(), subject.getName(), topics);
    }
}
