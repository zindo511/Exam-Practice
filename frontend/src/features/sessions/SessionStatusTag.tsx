import type { SessionStatus } from './api';
import { SESSION_STATUS_LABEL } from './format';
import styles from './SessionStatusTag.module.css';

export function SessionStatusTag({ status }: { status: SessionStatus }) {
    return (
        <span className={styles[status]}>
            <span aria-hidden="true" className={styles.dot} />
            {SESSION_STATUS_LABEL[status]}
        </span>
    );
}
