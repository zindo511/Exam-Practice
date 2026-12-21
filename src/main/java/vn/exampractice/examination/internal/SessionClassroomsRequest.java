package vn.exampractice.examination.internal;

import java.util.List;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Body của {@code PUT /api/exam/sessions/{id}/classrooms}: danh sách lớp mới, thay cả danh sách cũ. */
record SessionClassroomsRequest(
        @NotEmpty(message = "Chọn ít nhất một lớp")
        @Size(max = SessionRequest.MAX_CLASSROOMS, message = "Tối đa 50 lớp")
        List<@NotNull(message = "Không được để trống") Long> classroomIds) {
}
