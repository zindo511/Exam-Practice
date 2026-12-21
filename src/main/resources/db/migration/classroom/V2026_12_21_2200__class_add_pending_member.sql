-- Học sinh nhập mã lớp thì chờ giáo viên duyệt mới thành thành viên (ADR-0037). Người đang trong lớp giữ nguyên.
ALTER TABLE class_member DROP CONSTRAINT ck_class_member_status;
ALTER TABLE class_member
    ADD CONSTRAINT ck_class_member_status CHECK (status IN ('PENDING', 'ACTIVE', 'REMOVED'));
