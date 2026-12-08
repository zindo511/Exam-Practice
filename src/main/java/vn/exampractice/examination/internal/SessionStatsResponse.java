package vn.exampractice.examination.internal;

/** Số kỳ thi theo trạng thái của mọi giáo viên, cho trang tổng quan của admin (ADR-0030). */
record SessionStatsResponse(long scheduled, long open, long closed, long cancelled) {
}
