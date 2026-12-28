import { StatusTag, type StatusTone } from '../../shared/StatusTag';
import type { AttemptStatus } from './api';
import { ATTEMPT_STATUS_LABEL } from './format';

const TONE: Record<AttemptStatus, StatusTone> = {
    IN_PROGRESS: 'info',
    SUBMITTED: 'success',
    EXPIRED: 'neutral',
    LOCKED: 'warning',
};

/** Trạng thái một bài làm, ở các trang của giáo viên. */
export function AttemptStatusTag({ status }: { status: AttemptStatus }) {
    return <StatusTag tone={TONE[status]}>{ATTEMPT_STATUS_LABEL[status]}</StatusTag>;
}
