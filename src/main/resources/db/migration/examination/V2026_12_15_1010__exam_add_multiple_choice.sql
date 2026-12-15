-- Câu trắc nghiệm nhiều đáp án đúng trong bản chụp đề và bài làm (ADR-0033), chép từ design_question lúc mở kỳ thi.
-- correct_options_json / original_correct_options_json: mảng vị trí đúng hiện tại / lúc chụp đề (ADR-0027).
-- selected_options_json: mảng vị trí học sinh chọn, không rỗng (bỏ hết lựa chọn là xóa dòng).
-- Dữ liệu có sẵn không đổi và thỏa các ràng buộc mới.
ALTER TABLE exam_session_question
    ADD COLUMN correct_options_json TEXT,
    ADD COLUMN original_correct_options_json TEXT,
    DROP CONSTRAINT ck_exam_session_question_type,
    DROP CONSTRAINT ck_exam_session_question_answer_by_type,
    ADD CONSTRAINT ck_exam_session_question_type CHECK (type IN ('SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'SHORT_ANSWER')),
    ADD CONSTRAINT ck_exam_session_question_answer_by_type CHECK (
        (type = 'SINGLE_CHOICE' AND correct_option IS NOT NULL
            AND correct_options_json IS NULL AND accepted_answers_json IS NULL)
        OR (type = 'MULTIPLE_CHOICE' AND correct_option IS NULL
            AND correct_options_json IS NOT NULL AND accepted_answers_json IS NULL)
        OR (type = 'SHORT_ANSWER' AND correct_option IS NULL
            AND correct_options_json IS NULL AND accepted_answers_json IS NOT NULL));

ALTER TABLE exam_answer
    ADD COLUMN selected_options_json TEXT,
    DROP CONSTRAINT ck_exam_answer_one_kind,
    ADD CONSTRAINT ck_exam_answer_one_kind CHECK (num_nonnulls(selected_option, text_answer, selected_options_json) = 1);
