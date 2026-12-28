import { useEffect, useEffectEvent } from 'react';
import { queryOptions, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { PageResponse } from '../../shared/page';
import { getResults, listSessionQuestions, type ResultFilter, type Session } from './api';

/** Dữ liệu vừa tải trước xong thì bảng hiện lên dùng luôn, không gọi lại ngay lần nữa. */
const PREFETCHED_MS = 5_000;

export function resultsQuery(sessionId: number, page: number, filter: ResultFilter | 'ALL', classroomId: number | null) {
    return queryOptions({
        queryKey: ['session-results', sessionId, page, filter, classroomId],
        queryFn: () => getResults(sessionId, page, filter === 'ALL' ? null : filter, classroomId),
        staleTime: PREFETCHED_MS,
    });
}

export function sessionQuestionsQuery(sessionId: number) {
    return queryOptions({
        queryKey: ['session-questions', sessionId],
        queryFn: () => listSessionQuestions(sessionId),
        staleTime: PREFETCHED_MS,
    });
}

/**
 * Mở thẳng trang bằng link hoặc tải lại: tải nội dung cùng lúc với kỳ thi, không đợi kỳ thi về rồi mới tải. Kỳ thi có sẵn
 * trong cache thì nội dung tự tải ngay nên không cần. Tải trước mà lỗi thì bỏ qua: trang dựa vào trạng thái kỳ thi để
 * biết có hiện nội dung hay không, hiện thì tự tải lại.
 */
function usePrefetchWithSession(sessionId: number, prefetch: (queryClient: QueryClient) => Promise<void>): void {
    const queryClient = useQueryClient();
    const run = useEffectEvent(prefetch);
    useEffect(() => {
        if (Number.isInteger(sessionId) && queryClient.getQueryData(['session', sessionId]) === undefined) {
            void run(queryClient);
        }
    }, [queryClient, sessionId]);
}

/** Bảng điểm như lúc vừa mở trang: trang đầu, chưa lọc. */
export function usePrefetchResults(sessionId: number): void {
    usePrefetchWithSession(sessionId, (client) => client.prefetchQuery(resultsQuery(sessionId, 0, 'ALL', null)));
}

export function usePrefetchSessionQuestions(sessionId: number): void {
    usePrefetchWithSession(sessionId, (client) => client.prefetchQuery(sessionQuestionsQuery(sessionId)));
}

/** Tên hiệu ứng chuyển trang (transitions.tsx) của tên kỳ thi. */
export function sessionTitleName(sessionId: number): string {
    return `session-title-${sessionId}`;
}

/** Kỳ thi trong các danh sách đã tải, để vào trang chi tiết là hiện ngay trong lúc tải bản mới. */
export function findListedSession(queryClient: QueryClient, sessionId: number): Session | undefined {
    return queryClient.getQueriesData<PageResponse<Session>>({ queryKey: ['sessions'] })
        .flatMap(([, page]) => page?.content ?? []).find((session) => session.id === sessionId);
}
