package vn.exampractice.examdesign.internal;

/**
 * Một câu sắp nhập bị trùng. Chỉ trả về câu trùng; câu không có trong danh sách là không trùng.
 *
 * @param index       vị trí câu trong request, từ 0
 * @param existing    câu có sẵn trong ngân hàng trùng với câu này; rỗng nếu chỉ trùng trong đoạn dán
 * @param duplicateOf vị trí câu đứng trước trong request mà câu này lặp lại; rỗng nếu trùng ngân hàng
 */
record DuplicateResponse(int index, QuestionResponse existing, Integer duplicateOf) {
}
