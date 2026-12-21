package vn.exampractice.classroom.dto;

/** Một học sinh đang là thành viên của một lớp, trả cho module khác qua {@code ClassroomApi}. */
public record ClassroomStudent(Long classroomId, Long studentId) {
}
