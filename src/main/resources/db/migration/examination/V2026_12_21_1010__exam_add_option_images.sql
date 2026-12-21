-- Bản chụp hình của từng lựa chọn lúc mở kỳ thi (ADR-0036); NULL là câu không có hình lựa chọn.
ALTER TABLE exam_session_question ADD COLUMN option_image_keys_json TEXT;
