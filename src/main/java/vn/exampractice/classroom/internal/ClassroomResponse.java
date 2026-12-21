package vn.exampractice.classroom.internal;

import java.time.Instant;

/**
 * Lớp học theo góc nhìn của giáo viên sở hữu.
 *
 * @param memberCount số học sinh đang trong lớp, không tính người chờ duyệt và người đã bị xóa
 * @param pendingCount số học sinh chờ duyệt
 */
record ClassroomResponse(Long id, String name, String joinCode, boolean joinOpen, boolean archived,
                         long memberCount, long pendingCount, Instant createdAt) {

    static ClassroomResponse from(Classroom classroom, long memberCount, long pendingCount) {
        return new ClassroomResponse(classroom.getId(), classroom.getName(), classroom.getJoinCode(),
                classroom.isJoinOpen(), classroom.isArchived(), memberCount, pendingCount,
                classroom.getCreatedAt());
    }
}
