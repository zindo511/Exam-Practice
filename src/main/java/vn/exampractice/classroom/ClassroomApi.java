package vn.exampractice.classroom;

import java.util.Collection;
import java.util.List;
import java.util.Set;

import vn.exampractice.classroom.dto.ClassroomStudent;
import vn.exampractice.classroom.dto.ClassroomSummary;

/**
 * Cổng gọi đồng bộ cho module khác (ADR-0004, ADR-0037): lớp nào của giáo viên, học sinh nào thuộc lớp nào.
 * Module classroom không biết kỳ thi; ai được vào kỳ thi là do examination quyết định.
 */
public interface ClassroomApi {

    /**
     * Các lớp trong {@code classroomIds} mà giáo viên giao bài được: của giáo viên này và chưa lưu trữ. Lớp
     * không thỏa thì không có trong kết quả.
     */
    List<ClassroomSummary> findAssignableClassrooms(Collection<Long> classroomIds, Long teacherId);

    /**
     * ID các lớp học sinh đang là thành viên, <b>kể cả lớp đã lưu trữ</b>, vì bài đã giao cho lớp vẫn chạy sau
     * khi lưu trữ.
     */
    Set<Long> findClassroomIdsOfStudent(Long studentId);

    /**
     * Học sinh đang là thành viên của các lớp, kể cả lớp đã lưu trữ. Học sinh thuộc nhiều lớp thì có nhiều dòng,
     * mỗi lớp một dòng.
     */
    List<ClassroomStudent> findStudents(Collection<Long> classroomIds);
}
