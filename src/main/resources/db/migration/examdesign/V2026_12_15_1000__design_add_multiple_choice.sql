-- Câu trắc nghiệm nhiều đáp án đúng (ADR-0033): học sinh chọn mọi lựa chọn đúng, chỉ được điểm khi chọn đúng hết.
-- correct_options_json là mảng vị trí đúng trong options_json, bắt đầu từ 0, đã sắp xếp, ví dụ [0,2].
-- Câu có sẵn không đổi: correct_options_json rỗng vẫn thỏa ràng buộc mới.
ALTER TABLE design_question
    ADD COLUMN correct_options_json TEXT,
    DROP CONSTRAINT ck_design_question_type,
    DROP CONSTRAINT ck_design_question_answer_by_type,
    ADD CONSTRAINT ck_design_question_type CHECK (type IN ('SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'SHORT_ANSWER')),
    ADD CONSTRAINT ck_design_question_answer_by_type CHECK (
        (type = 'SINGLE_CHOICE' AND correct_option IS NOT NULL
            AND correct_options_json IS NULL AND accepted_answers_json IS NULL)
        OR (type = 'MULTIPLE_CHOICE' AND correct_option IS NULL
            AND correct_options_json IS NOT NULL AND accepted_answers_json IS NULL)
        OR (type = 'SHORT_ANSWER' AND correct_option IS NULL
            AND correct_options_json IS NULL AND accepted_answers_json IS NOT NULL));
