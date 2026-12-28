import { StatusTag, type StatusTone } from '../../shared/StatusTag';
import type { SessionStatus } from './api';
import { SESSION_STATUS_LABEL } from './format';

const TONE: Record<SessionStatus, StatusTone> = {
    SCHEDULED: 'info',
    OPEN: 'success',
    CLOSED: 'neutral',
    CANCELLED: 'danger',
};

export function SessionStatusTag({ status }: { status: SessionStatus }) {
    return <StatusTag tone={TONE[status]}>{SESSION_STATUS_LABEL[status]}</StatusTag>;
}
