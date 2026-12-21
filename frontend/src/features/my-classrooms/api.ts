import { http } from '../../shared/http';

/** Lớp học sinh đang tham gia (ADR-0037); không có mã lớp và danh sách thành viên. */
export type MyClassroom = {
    id: number;
    name: string;
    /** Rỗng khi không tìm thấy tài khoản giáo viên. */
    teacherName: string | null;
};

export const MY_CLASSROOMS_KEY = ['my-classrooms'];

/**
 * Vào lớp bằng mã lớp; đã trong lớp thì trả lại lớp đó. Mã sai hoặc lớp đang khóa báo `INVALID_CLASS_CODE`; bị giáo
 * viên xóa khỏi lớp báo `CLASS_MEMBER_REMOVED`; sai quá 5 lần trong 15 phút báo `CLASS_CODE_ATTEMPTS_EXCEEDED`.
 */
export function joinClassroom(joinCode: string): Promise<MyClassroom> {
    return http.post('/api/classrooms/join', { joinCode });
}

export function listMyClassrooms(): Promise<MyClassroom[]> {
    return http.get('/api/classrooms/mine');
}

export function getMyClassroom(id: number): Promise<MyClassroom> {
    return http.get(`/api/classrooms/mine/${id}`);
}
