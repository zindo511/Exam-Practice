import type { ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { ApiError } from '../../shared/http';
import { QueryError } from '../../shared/QueryError';
import { PageSkeleton } from '../../shared/Skeletons';
import { StatusView } from '../../shared/StatusView';
import { getSession, type Session } from './api';
import { findListedSession } from './queries';

type Props = {
    children: (session: Session) => ReactNode;
    /** Hiện ngay bằng dữ liệu của danh sách vừa xem. Trang có biểu mẫu thì không: biểu mẫu phải mở với giá trị mới nhất. */
    showListed?: boolean;
};

/** Tải kỳ thi theo `:sessionId` trên URL rồi mới hiện trang; dùng chung cho tab Tổng quan và Cài đặt. */
export function SessionGate({ children, showListed = false }: Props) {
    const queryClient = useQueryClient();
    const id = Number(useParams().sessionId);
    const session = useQuery({
        queryKey: ['session', id],
        queryFn: () => getSession(id),
        enabled: Number.isInteger(id),
        placeholderData: showListed ? () => findListedSession(queryClient, id) : undefined,
        // Kỳ thi tự mở, tự đóng theo giờ; tải lại để nút và trạng thái đúng với server.
        refetchInterval: (query) => {
            const status = query.state.data?.status;
            return status === 'SCHEDULED' || status === 'OPEN' ? 10_000 : false;
        },
    });

    const notFound = !Number.isInteger(id)
        || (session.error instanceof ApiError && session.error.code === 'SESSION_NOT_FOUND');
    if (notFound) {
        return (
            <StatusView
                centered={false}
                status="404"
                title="Không tìm thấy kỳ thi"
                subTitle="Kỳ thi không tồn tại hoặc thuộc giáo viên khác."
                actionLabel="Về danh sách kỳ thi"
                to="/teacher/sessions"
            />
        );
    }
    if (session.data === undefined) {
        if (session.isError) {
            return <QueryError error={session.error} onRetry={() => void session.refetch()} />;
        }
        return <PageSkeleton />;
    }
    return children(session.data);
}
