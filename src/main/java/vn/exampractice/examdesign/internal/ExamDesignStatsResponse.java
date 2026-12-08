package vn.exampractice.examdesign.internal;

/** Số đề và số câu hỏi đang dùng (chưa lưu trữ) của mọi giáo viên, cho trang tổng quan của admin (ADR-0030). */
record ExamDesignStatsResponse(long exams, long questions) {
}
