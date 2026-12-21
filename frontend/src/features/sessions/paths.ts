/** Trang xem bài làm của một học sinh; file nhỏ riêng để trang kết quả dẫn tới mà không kéo theo cả trang đó. */
export function attemptPath(sessionId: number, attemptId: number): string {
    return `/teacher/sessions/${sessionId}/attempts/${attemptId}`;
}
