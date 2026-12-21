package vn.exampractice.examination.dto;

import java.util.List;

/**
 * Một lớp được giao kỳ thi và học sinh của lớp (ADR-0037). Kỳ thi chưa đóng thì là học sinh đang trong lớp; đã đóng
 * thì là danh sách chụp lúc đóng. Học sinh thuộc hai lớp được giao có mặt ở cả hai.
 */
public record SessionClassroom(Long id, String name, List<Long> studentIds) {

    public SessionClassroom {
        studentIds = List.copyOf(studentIds);
    }
}
