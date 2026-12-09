-- Tín hiệu kết nối (heartbeat) mới nhất của từng bài làm đang giám sát (ADR-0031).
-- Mỗi bài làm đúng một dòng, cập nhật bằng UPSERT theo attempt_id; không có foreign key xuyên module (ADR-0007).
-- Chỉ dùng để hiển thị trạng thái trực tuyến / mất kết nối và câu đang xem trên màn giám sát, không ghi vào nhật ký vi phạm.
CREATE TABLE proctor_presence (
    attempt_id       BIGINT PRIMARY KEY,
    session_id       BIGINT                   NOT NULL,
    student_id       BIGINT                   NOT NULL,
    last_seen_at     TIMESTAMP WITH TIME ZONE NOT NULL,
    current_question INTEGER,
    CONSTRAINT ck_proctor_presence_current_question CHECK (current_question IS NULL OR current_question >= 1)
);

CREATE INDEX idx_proctor_presence_session ON proctor_presence (session_id);
