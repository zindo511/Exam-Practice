-- Đảo thứ tự câu hỏi và đảo thứ tự lựa chọn câu trắc nghiệm của kỳ thi.
-- Mặc định FALSE để kỳ thi tạo trước migration này giữ nguyên thứ tự đề gốc.
ALTER TABLE exam_session
    ADD COLUMN shuffle_questions BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN shuffle_options BOOLEAN NOT NULL DEFAULT FALSE;

-- Seed đảo cố định cho từng bài làm lúc bắt đầu; NULL là không đảo.
-- Lưu riêng trên từng bài làm để tải lại, nộp bài hay xem lại kết quả luôn giữ đúng thứ tự học sinh đã thấy,
-- đồng thời giáo viên đổi cài đặt đảo không làm xáo trộn bài đang làm hay đã nộp.
ALTER TABLE exam_attempt
    ADD COLUMN question_order_seed BIGINT,
    ADD COLUMN option_order_seed BIGINT;
