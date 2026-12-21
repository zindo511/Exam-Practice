package vn.exampractice.classroom.internal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body của {@code POST /api/classrooms/join}. Mã được bỏ khoảng trắng hai đầu và đổi sang chữ hoa trước khi so. */
record JoinClassroomRequest(
        @NotBlank(message = "Không được để trống")
        @Size(max = 20, message = "Tối đa 20 ký tự")
        String joinCode) {
}
