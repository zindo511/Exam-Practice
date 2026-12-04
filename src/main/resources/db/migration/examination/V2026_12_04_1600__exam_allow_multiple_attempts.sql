-- Cho làm bài nhiều lần trong một kỳ thi (ADR-0026).

-- Số lần mỗi học sinh được làm: 1–100, 0 là không giới hạn. DEFAULT 1 để kỳ thi có trước migration này giữ
-- cách cũ (một lần). Giáo viên đổi được bất cứ lúc nào.
ALTER TABLE exam_session
    ADD COLUMN max_attempts INTEGER NOT NULL DEFAULT 1;
ALTER TABLE exam_session
    ADD CONSTRAINT ck_exam_session_max_attempts CHECK (max_attempts BETWEEN 0 AND 100);

-- attempt_number: lần thứ mấy của học sinh trong kỳ thi, từ 1. Bài làm có trước migration này là lần 1.
-- latest: lần mới nhất của học sinh; bảng điểm, màn giám sát và "Kỳ thi của tôi" đọc trạng thái từ lần này.
-- Bài đang làm luôn là lần mới nhất: chỉ được bắt đầu lần mới khi lần trước đã kết thúc.
ALTER TABLE exam_attempt
    ADD COLUMN attempt_number INTEGER NOT NULL DEFAULT 1;
ALTER TABLE exam_attempt
    ADD COLUMN latest BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE exam_attempt
    ADD CONSTRAINT ck_exam_attempt_number CHECK (attempt_number >= 1);
ALTER TABLE exam_attempt
    ADD CONSTRAINT ck_exam_attempt_in_progress_latest CHECK (latest OR status <> 'IN_PROGRESS');

-- Thay "mỗi học sinh một bài làm" (ADR-0010) bằng "mỗi lần một số thứ tự". Hai ràng buộc dưới cùng chặn việc
-- bấm "Bắt đầu" hai lần cùng lúc: cả hai lần sẽ lấy cùng số thứ tự và cùng là lần mới nhất.
ALTER TABLE exam_attempt
    DROP CONSTRAINT uq_exam_attempt_session_student;
ALTER TABLE exam_attempt
    ADD CONSTRAINT uq_exam_attempt_session_student_number UNIQUE (session_id, student_id, attempt_number);
CREATE UNIQUE INDEX uq_exam_attempt_latest ON exam_attempt (session_id, student_id) WHERE latest;
