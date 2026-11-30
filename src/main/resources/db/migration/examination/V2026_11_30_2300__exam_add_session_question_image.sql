-- Ảnh của câu trong bản chụp đề (ADR-0003, ADR-0023): chép key ảnh của câu hỏi lúc mở kỳ thi; rỗng nếu câu không
-- có ảnh. File không bao giờ bị sửa, nên giáo viên đổi ảnh câu gốc sau khi mở thì kỳ thi vẫn giữ ảnh cũ.
ALTER TABLE exam_session_question
    ADD COLUMN image_key VARCHAR(64);
