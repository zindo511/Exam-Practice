package vn.exampractice.identity.dto;

/** Tên và email đã liên kết của một user, để module khác gửi thư. */
public record EmailContact(String fullName, String email) {
}
