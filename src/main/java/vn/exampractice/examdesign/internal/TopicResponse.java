package vn.exampractice.examdesign.internal;

/**
 * Một chuyên đề trong cây phân loại (ADR-0035).
 *
 * @param questionCount số câu chưa lưu trữ thuộc chuyên đề
 */
record TopicResponse(Long id, Long subjectId, String name, long questionCount) {

    static TopicResponse from(Topic topic, long questionCount) {
        return new TopicResponse(topic.getId(), topic.getSubjectId(), topic.getName(), questionCount);
    }
}
