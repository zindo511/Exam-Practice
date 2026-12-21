package vn.exampractice.classroom.internal;

import java.util.List;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body của {@code POST /api/classrooms/{id}/members/approve}. Nhận đúng những người giáo viên đang thấy, để người
 * vừa xin vào sau đó không được duyệt theo.
 */
record ApproveMembersRequest(
        @NotEmpty(message = "Chọn ít nhất một học sinh")
        @Size(max = 100, message = "Tối đa 100 học sinh mỗi lần")
        List<@NotNull(message = "Không được để trống") Long> studentIds) {
}
