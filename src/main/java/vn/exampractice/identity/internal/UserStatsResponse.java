package vn.exampractice.identity.internal;

/** Số liệu tài khoản cho trang tổng quan của admin (ADR-0030). */
record UserStatsResponse(long students, long teachers, long admins, long pending, long locked) {
}
