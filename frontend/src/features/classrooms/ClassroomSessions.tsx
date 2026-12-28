import { useState } from 'react';
import { Button } from 'antd';
import { CalendarOutlined, PlusOutlined } from '@ant-design/icons';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { EmptyState } from '../../shared/EmptyState';
import { QueryError } from '../../shared/QueryError';
import { CardListSkeleton } from '../../shared/Skeletons';
import { listSessions } from '../sessions/api';
import { SessionCards } from '../sessions/SessionCards';
import styles from '../sessions/Sessions.module.css';

type Props = {
    classroomId: number;
    /** Mở hộp thoại tạo kỳ thi cho lớp; lớp đã lưu trữ thì bỏ trống. */
    onAssign?: () => void;
};

/**
 * Tab "Kỳ thi" của lớp. Danh sách lấy từ API kỳ thi (`?classroomId=`), không phải API lớp học, vì module lớp học
 * không biết kỳ thi (ADR-0037).
 */
export function ClassroomSessions({ classroomId, onAssign }: Props) {
    const [page, setPage] = useState(0);
    const sessions = useQuery({
        queryKey: ['sessions', 'classroom', classroomId, page],
        queryFn: () => listSessions(page, null, '', classroomId),
        placeholderData: keepPreviousData,
        // Kỳ thi tự mở, tự đóng theo giờ, nên tải lại định kỳ để trạng thái không cũ.
        refetchInterval: 30_000,
    });
    const data = sessions.data;

    return (
        <section aria-label="Kỳ thi của lớp">
            {sessions.isError && <QueryError error={sessions.error} onRetry={() => void sessions.refetch()} />}
            {sessions.isPending && <CardListSkeleton />}
            {data !== undefined && data.content.length === 0 && (
                <div className={styles.emptyCard}>
                    <EmptyState
                        compact
                        icon={<CalendarOutlined />}
                        title="Lớp chưa được giao kỳ thi nào"
                        description="Kỳ thi giao cho lớp hiện sẵn ở trang của học sinh, vào thẳng không cần mã."
                        actions={onAssign === undefined ? undefined : (
                            <Button icon={<PlusOutlined />} onClick={onAssign}>Giao kỳ thi</Button>
                        )}
                    />
                </div>
            )}
            {data !== undefined && data.content.length > 0 && (
                <SessionCards data={data} loading={sessions.isPlaceholderData} onPageChange={setPage} inClassroom />
            )}
        </section>
    );
}
