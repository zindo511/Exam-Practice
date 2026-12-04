-- Loại câu và đáp án chấp nhận được trong bản chụp đề (ADR-0003, ADR-0025), chép từ design_question lúc mở
-- kỳ thi. Câu đã chụp đều là trắc nghiệm nên nhận DEFAULT 'SINGLE_CHOICE'.
ALTER TABLE exam_session_question
    ADD COLUMN type VARCHAR(20) NOT NULL DEFAULT 'SINGLE_CHOICE',
    ADD COLUMN accepted_answers_json TEXT,
    ALTER COLUMN correct_option DROP NOT NULL,
    ADD CONSTRAINT ck_exam_session_question_type CHECK (type IN ('SINGLE_CHOICE', 'SHORT_ANSWER')),
    ADD CONSTRAINT ck_exam_session_question_answer_by_type CHECK (
        (type = 'SINGLE_CHOICE' AND correct_option IS NOT NULL AND accepted_answers_json IS NULL)
        OR (type = 'SHORT_ANSWER' AND correct_option IS NULL AND accepted_answers_json IS NOT NULL));
