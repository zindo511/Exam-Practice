package vn.exampractice.examdesign.internal;

/**
 * Một thư mục trong danh sách phẳng; giao diện tự dựng cây theo {@code parentId}.
 *
 * @param parentId  rỗng là thư mục gốc
 * @param examCount số đề chưa lưu trữ nằm trực tiếp trong thư mục (không tính thư mục con)
 */
record ExamFolderResponse(Long id, Long parentId, String name, long examCount) {

    static ExamFolderResponse from(ExamFolder folder, long examCount) {
        return new ExamFolderResponse(folder.getId(), folder.getParentId(), folder.getName(), examCount);
    }
}
