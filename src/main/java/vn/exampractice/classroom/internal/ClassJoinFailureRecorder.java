package vn.exampractice.classroom.internal;

import java.time.Instant;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Ghi một lần nhập sai mã lớp trong <b>transaction riêng</b>: sau khi ghi, service ném lỗi làm transaction của
 * request bị rollback, ghi chung thì lần sai cũng mất. Phải là bean riêng để lời gọi đi qua proxy của Spring.
 */
@Component
class ClassJoinFailureRecorder {

    private final ClassJoinFailureRepository repository;

    ClassJoinFailureRecorder(ClassJoinFailureRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    void record(Long studentId, Instant now) {
        repository.save(new ClassJoinFailure(studentId, now));
    }
}
