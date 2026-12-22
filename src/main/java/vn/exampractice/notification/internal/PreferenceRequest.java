package vn.exampractice.notification.internal;

import jakarta.validation.constraints.NotNull;

/** Bật hoặc tắt nhận email thông báo. */
record PreferenceRequest(@NotNull(message = "Không được để trống") Boolean emailEnabled) {
}
