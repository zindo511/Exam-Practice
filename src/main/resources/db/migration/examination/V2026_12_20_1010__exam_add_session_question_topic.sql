-- Phân loại của câu lúc mở kỳ thi (ADR-0035), để sau này thống kê theo chuyên đề và mức độ.
-- Chụp cả tên, vì giáo viên có thể đổi tên hoặc xóa chuyên đề sau đó.
-- topic_id là ID design_topic, chỉ để gom nhóm, không có foreign key xuyên module (ADR-0007).
-- Câu chưa phân loại và kỳ thi mở trước đây có các cột rỗng.
ALTER TABLE exam_session_question
    ADD COLUMN topic_id BIGINT,
    ADD COLUMN topic_name VARCHAR(100),
    ADD COLUMN subject_name VARCHAR(100),
    ADD COLUMN difficulty VARCHAR(20),
    ADD CONSTRAINT ck_exam_session_question_difficulty CHECK (difficulty IN ('KNOW', 'UNDERSTAND', 'APPLY'));
