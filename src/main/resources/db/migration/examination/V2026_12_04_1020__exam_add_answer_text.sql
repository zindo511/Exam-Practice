-- Đáp án gõ của câu trả lời ngắn (ADR-0025). Mỗi dòng có đúng một trong hai: lựa chọn (trắc nghiệm) hoặc
-- text (trả lời ngắn). Đáp án có sẵn đều có selected_option nên thỏa ràng buộc mới.
ALTER TABLE exam_answer
    ADD COLUMN text_answer VARCHAR(200),
    ALTER COLUMN selected_option DROP NOT NULL,
    ADD CONSTRAINT ck_exam_answer_one_kind CHECK ((selected_option IS NULL) <> (text_answer IS NULL));
