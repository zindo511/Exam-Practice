-- Đáp án lúc chụp đề (ADR-0027): câu chỉ tính là đã điều chỉnh khi đang bị hủy hoặc đáp án khác đáp án gốc, để
-- hủy rồi bỏ hủy, hay đổi đáp án rồi đổi lại, không còn bị báo là đã điều chỉnh. Câu đã chụp lấy đáp án hiện tại
-- làm đáp án gốc; câu đã đổi đáp án trước bản này thì không còn biết đáp án ban đầu.
ALTER TABLE exam_session_question
    ADD COLUMN original_correct_option SMALLINT,
    ADD COLUMN original_accepted_answers_json TEXT;

UPDATE exam_session_question
SET original_correct_option = correct_option,
    original_accepted_answers_json = accepted_answers_json;
