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
    createdAt: string;
};

export type MemberStatus = 'ACTIVE' | 'REMOVED';

export type ClassMember = {
    studentId: number;
    /** Tên rỗng khi không tìm thấy tài khoản. */
    username: string | null;
    fullName: string | null;
    status: MemberStatus;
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

/** Lưu trữ lớp; chưa có cách khôi phục. */
export function archiveClassroom(id: number): Promise<void> {
    return http.delete(`/api/classrooms/${id}`);
}

/** Ai vào lớp trước đứng trước. */
export function listMembers(id: number, status: MemberStatus, page: number): Promise<PageResponse<ClassMember>> {
    return http.get(`/api/classrooms/${id}/members?status=${status}&page=${page}&size=${MEMBERS_PAGE_SIZE}`);
}

/** Học sinh bị xóa không tự vào lại bằng mã được, chỉ giáo viên khôi phục. */
export function removeMember(id: number, studentId: number): Promise<void> {
    return http.delete(`/api/classrooms/${id}/members/${studentId}`);
}

export function restoreMember(id: number, studentId: number): Promise<void> {
    return http.post(`/api/classrooms/${id}/members/${studentId}/restore`);
}
