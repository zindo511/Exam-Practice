-- Câu trắc nghiệm đúng sai và trọng số câu trong đề (ADR-0034).
-- Câu đúng sai: 4 ý lưu ở options_json, đáp án ở correct_flags_json là mảng 4 giá trị true/false, ví dụ
-- [true,false,true,true]. Câu có sẵn không đổi: correct_flags_json rỗng vẫn thỏa ràng buộc mới.
ALTER TABLE design_question
    ADD COLUMN correct_flags_json TEXT,
    DROP CONSTRAINT ck_design_question_type,
    DROP CONSTRAINT ck_design_question_answer_by_type,
    ADD CONSTRAINT ck_design_question_type
        CHECK (type IN ('SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER')),
    ADD CONSTRAINT ck_design_question_answer_by_type CHECK (
        (type = 'SINGLE_CHOICE' AND correct_option IS NOT NULL AND correct_options_json IS NULL
            AND correct_flags_json IS NULL AND accepted_answers_json IS NULL)
        OR (type = 'MULTIPLE_CHOICE' AND correct_option IS NULL AND correct_options_json IS NOT NULL
            AND correct_flags_json IS NULL AND accepted_answers_json IS NULL)
        OR (type = 'TRUE_FALSE' AND correct_option IS NULL AND correct_options_json IS NULL
            AND correct_flags_json IS NOT NULL AND accepted_answers_json IS NULL)
        OR (type = 'SHORT_ANSWER' AND correct_option IS NULL AND correct_options_json IS NULL
            AND correct_flags_json IS NULL AND accepted_answers_json IS NOT NULL));

-- Trọng số tương đối của câu trong đề; điểm bài = tổng (trọng số × tỉ lệ đạt) × thang điểm / tổng trọng số.
-- Câu có sẵn nhận trọng số 1 nên điểm chấm như trước (ADR-0016).
ALTER TABLE design_exam_question
    ADD COLUMN weight INTEGER NOT NULL DEFAULT 1,
    ADD CONSTRAINT ck_design_exam_question_weight CHECK (weight BETWEEN 1 AND 100);
