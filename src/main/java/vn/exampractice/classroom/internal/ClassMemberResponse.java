package vn.exampractice.classroom.internal;

import java.time.Instant;

import vn.exampractice.identity.dto.UserSummary;

/** Một học sinh trong danh sách thành viên giáo viên xem. */
record ClassMemberResponse(Long studentId, String username, String fullName, MemberStatus status, Instant joinedAt) {

    /** @param user rỗng nếu không tìm thấy tài khoản */
    static ClassMemberResponse from(ClassMember member, UserSummary user) {
        return new ClassMemberResponse(member.getStudentId(), user == null ? null : user.username(),
                user == null ? null : user.fullName(), member.getStatus(), member.getJoinedAt());
    }
}
