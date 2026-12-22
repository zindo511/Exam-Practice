package vn.exampractice.classroom.event;

import java.util.List;

/**
 * Giáo viên vừa cho học sinh vào lớp (ADR-0038).
 *
 * @param studentIds chỉ người vừa thành thành viên, không gồm người đã ở trong lớp
 */
public record ClassMembersApprovedEvent(Long classroomId, String classroomName, List<Long> studentIds) {

    public ClassMembersApprovedEvent {
        studentIds = List.copyOf(studentIds);
    }
}
