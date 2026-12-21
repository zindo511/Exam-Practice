package vn.exampractice.classroom.internal;

import vn.exampractice.identity.dto.UserSummary;

/**
 * Lớp học theo góc nhìn của học sinh: không có mã lớp và danh sách thành viên.
 *
 * @param pending đã nhập mã lớp nhưng giáo viên chưa duyệt; chưa mở được lớp
 */
record MyClassroomResponse(Long id, String name, String teacherName, boolean pending) {

    /** @param teacher rỗng nếu không tìm thấy tài khoản giáo viên */
    static MyClassroomResponse from(Classroom classroom, UserSummary teacher, boolean pending) {
        return new MyClassroomResponse(classroom.getId(), classroom.getName(),
                teacher == null ? null : teacher.fullName(), pending);
    }
}
