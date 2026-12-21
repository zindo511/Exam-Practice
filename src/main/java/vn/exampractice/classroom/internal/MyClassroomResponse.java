package vn.exampractice.classroom.internal;

import vn.exampractice.identity.dto.UserSummary;

/** Lớp học theo góc nhìn của học sinh trong lớp: không có mã lớp và danh sách thành viên. */
record MyClassroomResponse(Long id, String name, String teacherName) {

    /** @param teacher rỗng nếu không tìm thấy tài khoản giáo viên */
    static MyClassroomResponse from(Classroom classroom, UserSummary teacher) {
        return new MyClassroomResponse(classroom.getId(), classroom.getName(),
                teacher == null ? null : teacher.fullName());
    }
}
