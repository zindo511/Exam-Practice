import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
    AlertFilled,
    CheckCircleOutlined,
    ClockCircleOutlined,
    CloudSyncOutlined,
    DownOutlined,
    ExclamationCircleOutlined,
} from '@ant-design/icons';
import { formatClock } from './clock';
import styles from './ExamIsland.module.css';
import { islandStatus } from './islandStatus';

/** Lưu lâu hơn mức này mới báo "Đang lưu"; bình thường lưu xong rất nhanh, báo ngay thì chữ nháy ở mỗi lần chọn. */
const SAVING_NOTICE_MS = 1000;

function subscribeOnline(listener: () => void): () => void {
    window.addEventListener('online', listener);
    window.addEventListener('offline', listener);
    return () => {
        window.removeEventListener('online', listener);
        window.removeEventListener('offline', listener);
    };
}

/** `true` khi `active` đã kéo dài quá `ms`; hết `active` thì về `false` ngay. */
function useLasting(active: boolean, ms: number): boolean {
    const [lasting, setLasting] = useState(false);
    useEffect(() => {
        if (!active) {
            return undefined;
        }
        const timer = window.setTimeout(() => setLasting(true), ms);
        return () => {
            window.clearTimeout(timer);
            setLasting(false);
        };
    }, [active, ms]);
    return active && lasting;
}

type Props = {
    remaining: number;
    /** Còn ít giờ: đồng hồ chuyển nền đỏ và đổi icon. */
    lowTime: boolean;
    submitFailed: boolean;
    failedCount: number;
    savingCount: number;
    hasAnswers: boolean;
    /** Đề đang bị che thì không mở được danh sách câu. */
    disabled: boolean;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Phần nở ra: tiến độ, danh sách câu (khi bảng câu không nằm cạnh đề) và nút nộp. */
    children: ReactNode;
};

/**
 * Viên trạng thái nổi ở mép trên màn làm bài: thời gian còn lại và việc lưu, bấm vào thì nở ra tiến độ và nút nộp. Bề rộng
 * lúc thu gọn cố định nên không co giãn theo chữ. Trình đọc màn hình đọc trạng thái khi đổi, còn giờ thì chỉ đọc khi
 * người dùng tìm tới (các mốc 5 phút, 1 phút do màn làm bài báo).
 */
export function ExamIsland({ open, onOpenChange, disabled, lowTime, children, ...input }: Props) {
    const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine);
    const showSaving = useLasting(input.savingCount > 0, SAVING_NOTICE_MS);
    const { text, tone } = islandStatus({
        ...input,
        online,
        timeUp: input.remaining === 0,
        savingCount: showSaving ? input.savingCount : 0,
    });
    const clock = formatClock(input.remaining);
    const panelId = useId();
    const root = useRef<HTMLDivElement>(null);
    const toggle = useRef<HTMLButtonElement>(null);
    const expanded = open && !disabled;

    // Bấm ra ngoài, Tab ra ngoài hay Esc thì thu lại. Thu bằng Esc hoặc bằng nút bên trong thì trả focus về viên.
    useEffect(() => {
        if (!expanded) {
            return undefined;
        }
        function onOutside(event: Event): void {
            if (event.target instanceof Node && !root.current?.contains(event.target)) {
                onOpenChange(false);
            }
        }
        function onKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape') {
                onOpenChange(false);
            }
        }
        const container = root.current;
        document.addEventListener('pointerdown', onOutside);
        document.addEventListener('focusin', onOutside);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onOutside);
            document.removeEventListener('focusin', onOutside);
            document.removeEventListener('keydown', onKeyDown);
            // Phần nở ra vừa bị gỡ cùng nút đang focus thì focus rơi về body.
            if (document.activeElement === document.body && container?.isConnected) {
                toggle.current?.focus({ preventScroll: true });
            }
        };
    }, [expanded, onOpenChange]);

    const StatusIcon = tone === 'danger' ? ExclamationCircleOutlined : showSaving ? CloudSyncOutlined : CheckCircleOutlined;

    return (
        <div className={styles.dock}>
            <div ref={root} className={[styles.island, lowTime || tone === 'danger' ? styles.alert : '', expanded ? styles.open : ''].join(' ')}>
                <span className={styles.srOnly} role="timer" aria-label={`Còn lại ${clock}`}>{clock}</span>
                <span className={styles.srOnly} role="status">{text}</span>
                {/* Tên nút cố định: lấy theo đồng hồ thì trình đọc màn hình đọc lại mỗi giây khi nút đang focus. */}
                <button
                    ref={toggle}
                    type="button"
                    className={styles.pill}
                    aria-label="Tình trạng bài làm"
                    aria-expanded={expanded}
                    aria-controls={expanded ? panelId : undefined}
                    disabled={disabled}
                    onClick={() => onOpenChange(!open)}
                >
                    <span aria-hidden="true" className={lowTime ? styles.clockLow : styles.clock}>
                        {lowTime ? <AlertFilled /> : <ClockCircleOutlined />}
                        <span className={styles.time}>{clock}</span>
                    </span>
                    <span aria-hidden="true" className={tone === 'danger' ? styles.statusDanger : styles.status}>
                        <StatusIcon />
                        <span className={styles.statusText}>{text}</span>
                    </span>
                    <DownOutlined aria-hidden="true" className={styles.chevron} />
                </button>
                {expanded && (
                    <div id={panelId} className={styles.panel}>
                        <div className={styles.panelInner}>{children}</div>
                    </div>
                )}
            </div>
        </div>
    );
}
