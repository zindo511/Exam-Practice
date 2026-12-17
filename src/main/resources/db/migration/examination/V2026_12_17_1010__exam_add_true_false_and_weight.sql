-- Câu trắc nghiệm đúng sai và trọng số câu trong bản chụp đề và bài làm (ADR-0034), chép từ examdesign lúc mở kỳ thi.
-- correct_flags_json / original_correct_flags_json: đúng sai của 4 ý hiện tại / lúc chụp đề (ADR-0027),
-- ví dụ [true,false,true,true].
-- weight: trọng số điểm của câu; câu có sẵn nhận 1 nên điểm chấm lại vẫn như cũ (ADR-0016).
-- Dữ liệu có sẵn không đổi và thỏa các ràng buộc mới.
ALTER TABLE exam_session_question
    ADD COLUMN correct_flags_json TEXT,
    ADD COLUMN original_correct_flags_json TEXT,
    ADD COLUMN weight INTEGER NOT NULL DEFAULT 1,
    ADD CONSTRAINT ck_exam_session_question_weight CHECK (weight BETWEEN 1 AND 100),
    DROP CONSTRAINT ck_exam_session_question_type,
    DROP CONSTRAINT ck_exam_session_question_answer_by_type,
    ADD CONSTRAINT ck_exam_session_question_type
        CHECK (type IN ('SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER')),
    ADD CONSTRAINT ck_exam_session_question_answer_by_type CHECK (
        (type = 'SINGLE_CHOICE' AND correct_option IS NOT NULL AND correct_options_json IS NULL
            AND correct_flags_json IS NULL AND accepted_answers_json IS NULL)
        OR (type = 'MULTIPLE_CHOICE' AND correct_option IS NULL AND correct_options_json IS NOT NULL
            AND correct_flags_json IS NULL AND accepted_answers_json IS NULL)
        OR (type = 'TRUE_FALSE' AND correct_option IS NULL AND correct_options_json IS NULL
            AND correct_flags_json IS NOT NULL AND accepted_answers_json IS NULL)
        OR (type = 'SHORT_ANSWER' AND correct_option IS NULL AND correct_options_json IS NULL
            AND correct_flags_json IS NULL AND accepted_answers_json IS NOT NULL));

-- true_false_json: câu trả lời 4 ý, mỗi phần tử true, false hoặc null (chưa trả lời ý đó), có ít nhất một ý đã trả
-- lời (bỏ hết các ý là xóa dòng).
ALTER TABLE exam_answer
    ADD COLUMN true_false_json TEXT,
    DROP CONSTRAINT ck_exam_answer_one_kind,
    ADD CONSTRAINT ck_exam_answer_one_kind
        CHECK (num_nonnulls(selected_option, text_answer, selected_options_json, true_false_json) = 1);
