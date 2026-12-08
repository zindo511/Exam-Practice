-- Vai trò ADMIN và trạng thái tài khoản (ADR-0030).
-- Tài khoản đã có, kể cả giáo viên, đều là ACTIVE; chỉ giáo viên đăng ký từ nay mới phải chờ duyệt.
ALTER TABLE identity_user DROP CONSTRAINT ck_identity_user_role;
ALTER TABLE identity_user
    ADD CONSTRAINT ck_identity_user_role CHECK (role IN ('STUDENT', 'TEACHER', 'ADMIN'));

ALTER TABLE identity_user ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE identity_user ALTER COLUMN status DROP DEFAULT;
ALTER TABLE identity_user
    ADD CONSTRAINT ck_identity_user_status CHECK (status IN ('ACTIVE', 'PENDING', 'LOCKED'));
