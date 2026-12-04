-- Sửa đáp án và hủy câu trong kỳ thi đã mở (ADR-0027). Câu đã hủy được tính đúng cho mọi bài; adjusted_at là
-- lần cuối giáo viên sửa đáp án, hủy hoặc bỏ hủy câu, rỗng nếu chưa điều chỉnh.
ALTER TABLE exam_session_question
    ADD COLUMN voided BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN adjusted_at TIMESTAMPTZ;
