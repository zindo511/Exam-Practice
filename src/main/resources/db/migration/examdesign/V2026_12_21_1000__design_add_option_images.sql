-- Hình của từng lựa chọn (ADR-0036): mảng JSON dài bằng options_json, phần tử là key ảnh hoặc null.
-- Câu không có hình lựa chọn nào thì để NULL.
ALTER TABLE design_question ADD COLUMN option_image_keys_json TEXT;
