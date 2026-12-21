import { http } from '../../shared/http';
import type { PageResponse } from '../../shared/page';

/** Lớp học theo góc nhìn của giáo viên sở hữu (ADR-0037). */
export type Classroom = {
    id: number;
    name: string;
    /** Mã 8 ký tự học sinh dùng để vào lớp; khác mã tham gia kỳ thi. */
    joinCode: string;
    joinOpen: boolean;
    /** Lớp đã lưu trữ chỉ còn xem được. */
    archived: boolean;
    /** Số học sinh đang trong lớp. */
    memberCount: number;
    /** Số học sinh đã nhập mã lớp, chờ duyệt. */
    pendingCount: number;
    createdAt: string;
};

/** `PENDING` là chờ duyệt; `REMOVED` là bị từ chối hoặc đã xóa khỏi lớp. */
export type MemberStatus = 'PENDING' | 'ACTIVE' | 'REMOVED';

export type ClassMember = {
    studentId: number;
    /** Tên rỗng khi không tìm thấy tài khoản. */
    username: string | null;
    fullName: string | null;
    status: MemberStatus;
    /** Lúc xin vào khi đang chờ duyệt; lúc được duyệt khi đã trong lớp. */
    joinedAt: string;
};

export const MEMBERS_PAGE_SIZE = 50;

export const MAX_NAME_LENGTH = 100;

/** Key của mọi danh sách lớp phía giáo viên. */
export const CLASSROOMS_KEY = ['classrooms'];

/** Lớp mới tạo trước. Số lớp ít nên không phân trang. */
export function listClassrooms(archived = false): Promise<Classroom[]> {
    return http.get(`/api/classrooms?archived=${archived}`);
}

export function getClassroom(id: number): Promise<Classroom> {
    return http.get(`/api/classrooms/${id}`);
}

export function createClassroom(name: string): Promise<Classroom> {
    return http.post('/api/classrooms', { name });
}

export function renameClassroom(id: number, name: string): Promise<Classroom> {
    return http.put(`/api/classrooms/${id}`, { name });
}

/** Khóa hoặc mở lại việc vào lớp bằng mã; người đã trong lớp không bị ảnh hưởng. */
export function setClassroomJoinOpen(id: number, open: boolean): Promise<Classroom> {
    return http.post(`/api/classrooms/${id}/${open ? 'unlock-join' : 'lock-join'}`);
}

/** Sinh mã mới; mã và link cũ hết dùng được. */
export function changeClassroomCode(id: number): Promise<Classroom> {
    return http.post(`/api/classrooms/${id}/change-code`);
}

/** Lưu trữ lớp; khôi phục bằng `unarchiveClassroom`. */
export function archiveClassroom(id: number): Promise<void> {
    return http.delete(`/api/classrooms/${id}`);
}

/** Đưa lớp về đang dùng; việc vào lớp vẫn khóa tới khi mở lại. */
export function unarchiveClassroom(id: number): Promise<Classroom> {
    return http.post(`/api/classrooms/${id}/unarchive`);
}

/** Ai vào lớp trước đứng trước. */
export function listMembers(id: number, status: MemberStatus, page: number): Promise<PageResponse<ClassMember>> {
    return http.get(`/api/classrooms/${id}/members?status=${status}&page=${page}&size=${MEMBERS_PAGE_SIZE}`);
}

/** Từ chối người chờ duyệt, hoặc xóa khỏi lớp. Học sinh không tự vào lại bằng mã được, chỉ giáo viên cho vào lại. */
export function removeMember(id: number, studentId: number): Promise<void> {
    return http.delete(`/api/classrooms/${id}/members/${studentId}`);
}

/** Cho các học sinh vào lớp: duyệt người đang chờ, hoặc nhận lại người đã xóa. */
export function approveMembers(id: number, studentIds: number[]): Promise<void> {
    return http.post(`/api/classrooms/${id}/members/approve`, { studentIds });
}
