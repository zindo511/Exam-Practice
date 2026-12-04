-- Câu hỏi trả lời ngắn (ADR-0025): học sinh gõ một đáp án ngắn thay vì chọn lựa chọn.
-- Câu có sẵn đều là trắc nghiệm nên nhận DEFAULT 'SINGLE_CHOICE' và vẫn thỏa mọi ràng buộc mới.
-- Trả lời ngắn: options_json là [], correct_option rỗng, accepted_answers_json là mảng đáp án chấp nhận được,
-- ví dụ ["Hà Nội","Ha Noi"]. Trắc nghiệm: ngược lại, accepted_answers_json rỗng.
ALTER TABLE design_question
    ADD COLUMN type VARCHAR(20) NOT NULL DEFAULT 'SINGLE_CHOICE',
    ADD COLUMN accepted_answers_json TEXT,
    ALTER COLUMN correct_option DROP NOT NULL,
    ADD CONSTRAINT ck_design_question_type CHECK (type IN ('SINGLE_CHOICE', 'SHORT_ANSWER')),
    ADD CONSTRAINT ck_design_question_answer_by_type CHECK (
        (type = 'SINGLE_CHOICE' AND correct_option IS NOT NULL AND accepted_answers_json IS NULL)
        OR (type = 'SHORT_ANSWER' AND correct_option IS NULL AND accepted_answers_json IS NOT NULL));
