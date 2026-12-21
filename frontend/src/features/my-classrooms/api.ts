import { http } from '../../shared/http';

/** Lớp học sinh đang tham gia hoặc đang chờ duyệt (ADR-0037); không có mã lớp và danh sách thành viên. */
export type MyClassroom = {
    id: number;
    name: string;
    /** Rỗng khi không tìm thấy tài khoản giáo viên. */
    teacherName: string | null;
    /** Đã nhập mã lớp, chờ giáo viên duyệt; chưa mở được lớp. */
    pending: boolean;
};

export const MY_CLASSROOMS_KEY = ['my-classrooms'];

/**
 * Xin vào lớp bằng mã lớp, chờ giáo viên duyệt; đã trong lớp hoặc đang chờ thì trả lại lớp đó. Mã sai hoặc lớp đang khóa báo `INVALID_CLASS_CODE`; bị giáo
 * viên từ chối hoặc xóa khỏi lớp báo `CLASS_MEMBER_REMOVED`; sai quá 5 lần trong 15 phút báo `CLASS_CODE_ATTEMPTS_EXCEEDED`.
 */
export function joinClassroom(joinCode: string): Promise<MyClassroom> {
    return http.post('/api/classrooms/join', { joinCode });
}

export function listMyClassrooms(): Promise<MyClassroom[]> {
    return http.get('/api/classrooms/mine');
}

/** Hủy yêu cầu đang chờ duyệt, xin lại bằng mã được. Vừa được duyệt hoặc bị từ chối thì báo `CLASS_REQUEST_NOT_PENDING`. */
export function cancelJoinRequest(id: number): Promise<void> {
    return http.delete(`/api/classrooms/mine/${id}/request`);
}

export function getMyClassroom(id: number): Promise<MyClassroom> {
    return http.get(`/api/classrooms/mine/${id}`);
}
