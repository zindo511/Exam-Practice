-- Ảnh của câu hỏi (ADR-0023): key của file đã lưu qua FileStorage, ví dụ 3f2a...c91.svg; rỗng nếu câu không có ảnh.
-- File không bao giờ bị sửa: đổi ảnh là lưu file mới với key mới.
ALTER TABLE design_question
    ADD COLUMN image_key VARCHAR(64);
