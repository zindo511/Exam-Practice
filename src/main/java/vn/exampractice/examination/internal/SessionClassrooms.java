package vn.exampractice.examination.internal;

import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;
import vn.exampractice.classroom.ClassroomApi;
import vn.exampractice.classroom.dto.ClassroomStudent;
import vn.exampractice.classroom.dto.ClassroomSummary;
import vn.exampractice.examination.dto.SessionClassroom;
import vn.exampractice.shared.error.BusinessException;

/**
 * Phần nối kỳ thi với lớp học (ADR-0037), nơi duy nhất của examination gọi {@link ClassroomApi}: giao cho lớp nào,
 * ai được giao, và chụp danh sách lúc đóng. Các service gọi trong transaction của mình.
 */
@Component
class SessionClassrooms {

    private final SessionClassRepository classRepository;
    private final SessionRosterRepository rosterRepository;
    private final SessionParticipantRepository participantRepository;
    private final ClassroomApi classroomApi;

    SessionClassrooms(SessionClassRepository classRepository, SessionRosterRepository rosterRepository,
                      SessionParticipantRepository participantRepository, ClassroomApi classroomApi) {
        this.classRepository = classRepository;
        this.rosterRepository = rosterRepository;
        this.participantRepository = participantRepository;
        this.classroomApi = classroomApi;
    }

    /**
     * Đặt danh sách lớp được giao đúng bằng {@code classroomIds}. Lớp thêm mới phải là của giáo viên và chưa lưu
     * trữ ({@code CLASSROOM_NOT_AVAILABLE}); lớp đã giao từ trước thì giữ được dù đã lưu trữ.
     *
     * @return ID các lớp mới thêm; rỗng nếu chỉ bớt lớp hoặc không đổi
     */
    Set<Long> assign(ExamSession session, Collection<Long> classroomIds) {
        Set<Long> wanted = new LinkedHashSet<>(classroomIds);
        List<SessionClass> current = classRepository.findBySessionIdInOrderByIdAsc(List.of(session.getId()));
        Set<Long> added = new LinkedHashSet<>(wanted);
        current.forEach(assigned -> added.remove(assigned.getClassroomId()));

        Map<Long, String> names = classroomApi.findAssignableClassrooms(added, session.getTeacherId()).stream()
                .collect(Collectors.toMap(ClassroomSummary::id, ClassroomSummary::name));
        if (!names.keySet().containsAll(added)) {
            throw new BusinessException(ExaminationErrorCode.CLASSROOM_NOT_AVAILABLE);
        }
        classRepository.deleteAll(current.stream()
                .filter(assigned -> !wanted.contains(assigned.getClassroomId())).toList());
        classRepository.saveAll(added.stream()
                .map(id -> new SessionClass(session.getId(), id, names.get(id))).toList());
        return added;
    }

    /** Các lớp được giao của từng kỳ thi, một truy vấn; kỳ thi {@code CODE} không có trong kết quả. */
    Map<Long, List<SessionResponse.AssignedClass>> findBySession(Collection<Long> sessionIds) {
        if (sessionIds.isEmpty()) {
            return Map.of();
        }
        return classRepository.findBySessionIdInOrderByIdAsc(sessionIds).stream()
                .collect(Collectors.groupingBy(SessionClass::getSessionId, Collectors.mapping(
                        c -> new SessionResponse.AssignedClass(c.getClassroomId(), c.getClassroomName()),
                        Collectors.toList())));
    }

    /** ID các lớp học sinh đang thuộc về. */
    Set<Long> classroomIdsOf(Long studentId) {
        return classroomApi.findClassroomIdsOfStudent(studentId);
    }

    /** Học sinh có đang thuộc một lớp được giao kỳ thi này không. */
    boolean isAssigned(Long sessionId, Long studentId) {
        Set<Long> classroomIds = classroomIdsOf(studentId);
        return !classroomIds.isEmpty()
                && classRepository.existsBySessionIdAndClassroomIdIn(sessionId, classroomIds);
    }

    /** Chụp danh sách học sinh đang thuộc các lớp được giao; gọi đúng một lần, lúc đóng kỳ thi. */
    void captureRoster(ExamSession session) {
        if (session.getAccessMode() != AccessMode.CLASS) {
            return;
        }
        List<Long> classroomIds = classRepository.findBySessionIdInOrderByIdAsc(List.of(session.getId())).stream()
                .map(SessionClass::getClassroomId).toList();
        rosterRepository.saveAll(classroomApi.findStudents(classroomIds).stream()
                .map(s -> new SessionRosterEntry(session.getId(), s.classroomId(), s.studentId())).toList());
    }

    /**
     * Các lớp được giao kèm học sinh của từng lớp, để biết ai chưa vào thi. Kỳ thi đã đóng lấy từ bản chụp, chưa đóng
     * lấy theo lớp hiện tại; kỳ thi vào bằng mã hoặc đã bị hủy thì rỗng.
     */
    List<SessionClassroom> studentsByClass(ExamSession session) {
        if (session.getAccessMode() != AccessMode.CLASS || session.getStatus() == SessionStatus.CANCELLED) {
            return List.of();
        }
        List<SessionClass> classes = classRepository.findBySessionIdInOrderByIdAsc(List.of(session.getId()));
        Map<Long, List<Long>> students = session.getStatus() == SessionStatus.CLOSED
                ? rosterRepository.findBySessionIdOrderByIdAsc(session.getId()).stream()
                        .collect(Collectors.groupingBy(SessionRosterEntry::getClassroomId,
                                Collectors.mapping(SessionRosterEntry::getStudentId, Collectors.toList())))
                : classroomApi.findStudents(classes.stream().map(SessionClass::getClassroomId).toList()).stream()
                        .collect(Collectors.groupingBy(ClassroomStudent::classroomId,
                                Collectors.mapping(ClassroomStudent::studentId, Collectors.toList())));
        return classes.stream()
                .map(c -> new SessionClassroom(c.getClassroomId(), c.getClassroomName(),
                        students.getOrDefault(c.getClassroomId(), List.of())))
                .toList();
    }

    /** Học sinh được giao mà chưa vào kỳ thi, mỗi người một lần dù thuộc nhiều lớp. */
    static List<Long> notJoined(Collection<SessionClassroom> classrooms, Set<Long> joinedStudentIds) {
        return classrooms.stream()
                .flatMap(c -> c.studentIds().stream())
                .distinct()
                .filter(id -> !joinedStudentIds.contains(id))
                .toList();
    }

    /**
     * Sĩ số của một lớp và bao nhiêu người trong lớp đã vào từng kỳ thi. Kỳ thi đã đóng lấy từ bản chụp; kỳ thi
     * chưa đóng lấy theo lớp hiện tại; kỳ thi bị hủy thì không có trong kết quả.
     */
    Map<Long, SessionResponse.ClassProgress> progress(Long classroomId, Collection<ExamSession> sessions) {
        Map<Long, SessionResponse.ClassProgress> result = new HashMap<>();
        List<Long> closed = idsIn(sessions, Set.of(SessionStatus.CLOSED));
        if (!closed.isEmpty()) {
            closed.forEach(id -> result.put(id, new SessionResponse.ClassProgress(0, 0)));
            rosterRepository.countBySessionIds(classroomId, closed).forEach(count -> result.put(count.getSessionId(),
                    new SessionResponse.ClassProgress(count.getAssigned(), count.getJoined())));
        }
        List<Long> active = idsIn(sessions, Set.of(SessionStatus.SCHEDULED, SessionStatus.OPEN));
        if (!active.isEmpty()) {
            List<Long> students = classroomApi.findStudents(List.of(classroomId)).stream()
                    .map(ClassroomStudent::studentId).toList();
            active.forEach(id -> result.put(id, new SessionResponse.ClassProgress(students.size(), 0)));
            if (!students.isEmpty()) {
                participantRepository.countBySessionIdsAndStudentIds(active, students).forEach(count ->
                        result.put(count.getSessionId(),
                                new SessionResponse.ClassProgress(students.size(), count.getTotal())));
            }
        }
        return result;
    }

    private static List<Long> idsIn(Collection<ExamSession> sessions, Set<SessionStatus> statuses) {
        return sessions.stream().filter(s -> statuses.contains(s.getStatus())).map(ExamSession::getId).toList();
    }
}
