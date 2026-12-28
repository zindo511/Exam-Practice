import type { ReactNode } from 'react';
import { PageHeader } from '../../shared/PageHeader';
import { StatusTag } from '../../shared/StatusTag';
import { MovingTitle } from '../../shared/transitions';
import type { SessionStatus } from './api';
import { sessionTitleName } from './queries';
import { SessionStatusTag } from './SessionStatusTag';
import { SessionTabs, type SessionTab } from './SessionTabs';

type Props = {
    sessionId: number;
    title: string;
    status: SessionStatus;
    current: SessionTab;
    /** `false` thì hiện nhãn "Không giám sát". */
    proctored: boolean;
    /** Nút thao tác bên phải tiêu đề; trang không có nút thì bỏ trống. */
    actions?: ReactNode;
};

/**
 * Phần đầu chung của trang Tổng quan, Đề thi, Giám sát và Cài đặt: link quay lại, tiêu đề, trạng thái, nút thao tác, tab.
 * Dùng chung để chuyển tab không làm tiêu đề và thanh tab nhảy vị trí. Hàng tiêu đề luôn cao ít nhất
 * bằng một nút, nên có nút hay không thì thanh tab vẫn ở cùng chỗ.
 */
export function SessionHeader({ sessionId, title, status, current, proctored, actions }: Props) {
    return (
        <PageHeader
            title={<MovingTitle name={sessionTitleName(sessionId)}>{title}</MovingTitle>}
            back={{ to: '/teacher/sessions', label: 'Tất cả kỳ thi' }}
            tags={(
                <>
                    <SessionStatusTag status={status} />
                    {!proctored && <StatusTag tone="neutral" icon={null}>Không giám sát</StatusTag>}
                </>
            )}
            extra={actions}
        >
            {status !== 'CANCELLED' && <SessionTabs sessionId={sessionId} current={current} />}
        </PageHeader>
    );
}
