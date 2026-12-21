package vn.exampractice.classroom.internal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body của {@code POST /api/classrooms} và {@code PUT /api/classrooms/{id}}. */
record ClassroomRequest(
        @NotBlank(message = "Không được để trống")
        @Size(max = Classroom.MAX_NAME_LENGTH, message = "Tối đa 100 ký tự")
        String name) {
}
