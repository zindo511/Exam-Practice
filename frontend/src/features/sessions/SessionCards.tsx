import { useState } from 'react';
import { App, Button, Tooltip } from 'antd';
import { BarChartOutlined, CheckOutlined, CopyOutlined, EyeOutlined } from '@ant-design/icons';
import { Link } from 'react-router';
import { DateLeaf } from '../../shared/DateLeaf';
import { ListPagination } from '../../shared/ListPagination';
import type { PageResponse } from '../../shared/page';
import { MovingTitle } from '../../shared/transitions';
import { PAGE_SIZE, type Session } from './api';
import { formatRelativeRange } from './format';
import { sessionTitleName } from './queries';
import cards from './SessionCards.module.css';
import styles from './Sessions.module.css';
import { SessionRowActions } from './SessionRowActions';
import { SessionStatusTag } from './SessionStatusTag';

type Props = {
    data: PageResponse<Session>;
    /** Đang tải trang khác, dữ liệu đang hiện là của trang cũ. */
    loading: boolean;
    onPageChange: (page: number) => void;
    /** Danh sách trong trang một lớp: tiến độ tính theo sĩ số lớp, không hiện mã và tên lớp. */
    inClassroom?: boolean;
};

/** Danh sách kỳ thi của giáo viên, dùng ở trang Kỳ thi và tab Kỳ thi của lớp. Cùng kiểu thẻ với trang của học sinh. */
export function SessionCards({ data, loading, onPageChange, inClassroom = false }: Props) {
    return (
        <div>
            <ul className={loading ? cards.loading : cards.list} aria-busy={loading}>
                {data.content.map((session) => (
                    <SessionCard key={session.id} session={session} inClassroom={inClassroom} />
                ))}
            </ul>
            <ListPagination
                data={data}
                pageSize={PAGE_SIZE}
                className={cards.pagination}
                align="end"
                showTotal={(total) => `${total} kỳ thi`}
                onPageChange={onPageChange}
            />
        </div>
    );
}

function SessionCard({ session, inClassroom }: { session: Session; inClassroom: boolean }) {
    const live = session.status === 'OPEN';
    const past = session.status === 'CLOSED' || session.status === 'CANCELLED';
    // Kỳ thi đã xong thì mã không còn dùng được; trang của lớp thì học sinh vào thẳng, không cần mã.
    const hasCode = !inClassroom && !past;
    const className = [
        cards.card,
        inClassroom ? cards.withoutCodeColumn : '',
        hasCode ? '' : cards.withoutCode,
        live ? cards.live : past ? cards.past : '',
    ].join(' ');

    return (
        <li className={className}>
            <DateLeaf iso={session.startAt} live={live} />
            <div className={cards.main}>
                <div className={cards.headLine}>
                    <Link to={`/teacher/sessions/${session.id}`} className={cards.title}>
                        <MovingTitle name={sessionTitleName(session.id)}>{session.title}</MovingTitle>
                    </Link>
                    <SessionStatusTag status={session.status} />
                </div>
                <div className={cards.note}>{formatRelativeRange(session.startAt, session.endAt)}</div>
                {!inClassroom && session.accessMode === 'CLASS' && (
                    <div className={cards.note}>Giao cho {session.classrooms.map((c) => c.name).join(', ')}</div>
                )}
                {!session.proctored && <div className={cards.note}>Không giám sát</div>}
                {session.examUsable === false && (
                    <div className={cards.warning}>Đề không còn dùng được: tới giờ kỳ thi sẽ bị hủy.</div>
                )}
            </div>
            {hasCode && <div className={cards.code}><AccessCode session={session} /></div>}
            <div className={cards.progress}>
                {inClassroom ? <ClassProgress session={session} /> : <SubmitProgress session={session} />}
            </div>
            <div className={cards.action}><MainAction session={session} /></div>
            <div className={cards.menu}><SessionRowActions session={session} /></div>
        </li>
    );
}

/** Việc hay làm nhất theo trạng thái; việc khác nằm trong menu ⋯. */
function MainAction({ session }: { session: Session }) {
    if (session.status === 'OPEN') {
        return (
            <Link
                to={`/teacher/sessions/${session.id}/monitor`}
                className={cards.actionLink}
                aria-label={`Giám sát ${session.title}`}
            >
                <EyeOutlined aria-hidden="true" /> Giám sát
            </Link>
        );
    }
    if (session.status === 'CLOSED' && session.participantCount > 0) {
        return (
            <Link
                to={`/teacher/sessions/${session.id}`}
                className={cards.actionLink}
                aria-label={`Xem điểm ${session.title}`}
            >
                <BarChartOutlined aria-hidden="true" /> Xem điểm
            </Link>
        );
    }
    return null;
}

/** Mã tham gia kèm nút sao chép. */
export function AccessCode({ session }: { session: Session }) {
    const { message } = App.useApp();
    const [copied, setCopied] = useState(false);

    async function copy(): Promise<void> {
        try {
            await navigator.clipboard.writeText(session.accessCode);
            setCopied(true);
            message.success(`Đã sao chép mã ${session.accessCode}`);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            message.error(`Không sao chép được, hãy chép tay: ${session.accessCode}`);
        }
    }

    return (
        <>
            <div className={styles.codeRow}>
                <span className={styles.codePill}>{session.accessCode}</span>
                <Tooltip title={copied ? 'Đã sao chép' : 'Sao chép mã'}>
                    <Button
                        type="text"
                        size="small"
                        icon={copied ? <CheckOutlined /> : <CopyOutlined />}
                        className={copied ? styles.copiedIcon : styles.copyIcon}
                        aria-label={`Sao chép mã ${session.accessCode}`}
                        onClick={() => void copy()}
                    />
                </Tooltip>
            </div>
            {!session.joinOpen && (session.status === 'SCHEDULED' || session.status === 'OPEN') && (
                <div className={styles.muted}>Đã khóa tham gia</div>
            )}
        </>
    );
}

/** Số bài đã nộp trên số học sinh đã vào thi. */
function SubmitProgress({ session }: { session: Session }) {
    const { finishedCount: finished, participantCount: joined } = session;
    if (joined === 0) {
        return (
            <span className={styles.muted}>
                {session.status === 'CLOSED' || session.status === 'CANCELLED' ? 'Không ai thi' : 'Chưa có ai'}
            </span>
        );
    }
    return <ProgressBar value={finished} total={joined} label="đã nộp" />;
}

/** Chỉ đếm học sinh của lớp này; kỳ thi giao nhiều lớp thì mỗi lớp có số riêng. */
function ClassProgress({ session: { classProgress } }: { session: Session }) {
    return classProgress === null || classProgress.assigned === 0
        ? null
        : <ProgressBar value={classProgress.joined} total={classProgress.assigned} label="đã vào" />;
}

/** "3/5 đã nộp" cùng thanh tiến độ; đủ thì thanh xanh lá. */
function ProgressBar({ value, total, label }: { value: number; total: number; label: string }) {
    return (
        <span className={styles.progress}>
            <span className={styles.progressText}>
                <strong>{value}</strong>/{total} {label}
            </span>
            <span className={styles.progressTrack} aria-hidden="true">
                <span
                    className={value >= total ? styles.progressFillDone : styles.progressFill}
                    style={{ width: `${Math.round((value / total) * 100)}%` }}
                />
            </span>
        </span>
    );
}
