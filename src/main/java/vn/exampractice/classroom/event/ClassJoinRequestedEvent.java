package vn.exampractice.classroom.event;

/**
 * Học sinh vừa nhập đúng mã lớp và đang chờ duyệt (ADR-0038).
 */
public record ClassJoinRequestedEvent(Long classroomId, String classroomName, Long teacherId) {
}
