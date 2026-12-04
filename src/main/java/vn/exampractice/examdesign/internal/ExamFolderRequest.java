package vn.exampractice.examdesign.internal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Body của {@code POST /api/design/exam-folders} và {@code PUT /api/design/exam-folders/{id}}.
 *
 * @param parentId thư mục cha; rỗng là thư mục gốc
 */
record ExamFolderRequest(
        @NotBlank(message = "Không được để trống")
        @Size(max = ExamFolder.MAX_NAME_LENGTH, message = "Tối đa 100 ký tự")
        String name,

        Long parentId) {
}
