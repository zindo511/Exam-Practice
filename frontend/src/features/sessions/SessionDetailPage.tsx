import { useEffect, useState } from 'react';
import { Alert, App, Button, Flex } from 'antd';
import { CheckOutlined, CopyOutlined, LinkOutlined } from '@ant-design/icons';
import { Link, useParams } from 'react-router';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { cancelSession, closeSession, openSession, setJoinOpen, type Session } from './api';
import { formatDateTime, formatMaxAttempts, formatShuffle, VISIBILITY_OPTIONS } from './format';
import { usePrefetchResults } from './queries';
import { SessionGate } from './SessionGate';
import { SessionHeader } from './SessionHeader';
import { SessionResults } from './SessionResults';
import { useSessionAction } from './useSessionAction';
import styles from './Sessions.module.css';

export function SessionDetailPage() {
    usePrefetchResults(Number(useParams().sessionId));
    return <SessionGate showListed>{(session) => <SessionDetail session={session} />}</SessionGate>;
}

function SessionDetail({ session }: { session: Session }) {
    useDocumentTitle(`${session.title} – Tổng quan`);
    const { message, modal } = App.useApp();
    const action = useSessionAction(session);

    function confirm(
        title: string,
        content: string,
        okText: string,
        run: () => Promise<Session>,
        successMessage: string,
        danger = false,
    ): void {
        modal.confirm({
            title,
            content,
            okText,
            okButtonProps: { danger },
            cancelText: 'Hủy',
            onOk: () => action.mutateAsync({ run, successMessage }).catch(() => undefined),
        });
    }

    // Nút vừa bấm đổi thành "Đã chép" trong 2 giây, để thấy ngay ở chỗ vừa bấm thay vì chỉ có thông báo góc trên.
    const [copied, setCopied] = useState<'code' | 'link' | null>(null);
    useEffect(() => {
        if (copied === null) {
            return undefined;
        }
        const timer = setTimeout(() => setCopied(null), 2000);
        return () => clearTimeout(timer);
    }, [copied]);

    // Link lấy theo địa chỉ đang mở, nên chạy trên máy hay trên server đều đúng.
    const joinLink = `${window.location.origin}/join/${session.accessCode}`;

    async function copy(kind: 'code' | 'link'): Promise<void> {
        try {
            await navigator.clipboard.writeText(kind === 'code' ? session.accessCode : joinLink);
            setCopied(kind);
            message.success(kind === 'code' ? `Đã sao chép mã ${session.accessCode}` : 'Đã sao chép link tham gia');
        } catch {
            message.error(kind === 'code'
                ? 'Không sao chép được, hãy chép tay mã trên màn hình.'
                : `Không sao chép được, hãy chép tay link: ${joinLink}`);
        }
    }

    const active = session.status === 'SCHEDULED' || session.status === 'OPEN';
    const forClass = session.accessMode === 'CLASS';

    const info = (
        <section className={styles.infoPanel} aria-label="Thông tin kỳ thi">
            <div className={styles.infoGroup}>
                <h2 className={styles.panelTitle}>Lịch thi</h2>
                <dl className={styles.facts}>
                    <dt>Ai được thi</dt>
                    <dd>{forClass ? session.classrooms.map((c) => c.name).join(', ') : 'Ai có mã'}</dd>
                    {!active && (
                        <>
                            <dt>Mã tham gia</dt>
                            <dd>{session.accessCode} (không còn dùng được)</dd>
                        </>
                    )}
                    <dt>Giờ mở</dt>
                    <dd>{formatDateTime(session.startAt)}</dd>
                    <dt>Giờ đóng</dt>
                    <dd>{formatDateTime(session.endAt)}</dd>
                    <dt>Thời lượng</dt>
                    <dd>{session.durationMinutes === null ? 'Lấy từ đề khi mở kỳ thi' : `${session.durationMinutes} phút`}</dd>
                    {session.openedAt !== null && (
                        <>
                            <dt>Đã mở lúc</dt>
                            <dd>{formatDateTime(session.openedAt)}</dd>
                        </>
                    )}
                    {session.closedAt !== null && (
                        <>
                            <dt>Đã đóng lúc</dt>
                            <dd>{formatDateTime(session.closedAt)}</dd>
                        </>
                    )}
                </dl>
            </div>

            <div className={styles.infoGroup}>
                <h2 className={styles.panelTitle}>Đề và cài đặt</h2>
                <dl className={styles.facts}>
                    <dt>Đề</dt>
                    <dd><Link to={`/teacher/exams/${session.examId}`}>Xem đề gốc</Link></dd>
                    <dt>Thang điểm</dt>
                    <dd>{session.maxScore}</dd>
                    <dt>Số lần làm bài</dt>
                    <dd>{formatMaxAttempts(session.maxAttempts)}</dd>
                    <dt>Đảo đề</dt>
                    <dd>{formatShuffle(session.shuffleQuestions, session.shuffleOptions)}</dd>
                    <dt>Giám sát</dt>
                    <dd>{session.proctored ? 'Có' : 'Không'}</dd>
                    <dt>Học sinh được xem</dt>
                    <dd>{VISIBILITY_OPTIONS.find((option) => option.value === session.resultVisibility)?.label}</dd>
                </dl>
                {session.status !== 'CANCELLED' && (
                    <Link to={`/teacher/sessions/${session.id}/settings`} className={styles.settingsLink}>Đổi cài đặt</Link>
                )}
            </div>
        </section>
    );

    return (
        <Flex vertical gap={24}>
            <SessionHeader
                sessionId={session.id}
                title={session.title}
                status={session.status}
                current="overview"
                proctored={session.proctored}
                actions={active ? (
                    <>
                        {session.status === 'SCHEDULED' && (
                            <>
                                <Button
                                    danger
                                    onClick={() => confirm(
                                        'Hủy kỳ thi?',
                                        'Mã tham gia hết hiệu lực. Không hoàn tác được.',
                                        'Hủy kỳ thi',
                                        () => cancelSession(session.id),
                                        'Đã hủy kỳ thi',
                                        true,
                                    )}
                                >
                                    Hủy kỳ thi
                                </Button>
                                <Button
                                    type="primary"
                                    onClick={() => confirm(
                                        'Mở kỳ thi ngay?',
                                        'Học sinh đã vào phòng chờ có thể bắt đầu làm bài. Đề được chụp lúc này, sửa đề sau đó không ảnh hưởng kỳ thi.',
                                        'Mở ngay',
                                        () => openSession(session.id),
                                        'Đã mở kỳ thi',
                                    )}
                                >
                                    Mở sớm
                                </Button>
                            </>
                        )}
                        {session.status === 'OPEN' && (
                            <Button
                                danger
                                onClick={() => confirm(
                                    'Kết thúc kỳ thi ngay?',
                                    'Bài đang làm được chốt và chấm từ đáp án đã lưu. Không hoàn tác được.',
                                    'Kết thúc',
                                    () => closeSession(session.id),
                                    'Đã kết thúc kỳ thi',
                                    true,
                                )}
                            >
                                Kết thúc sớm
                            </Button>
                        )}
                    </>
                ) : undefined}
            />

            {session.examUsable === false && (
                <Alert
                    type="warning"
                    showIcon
                    title="Đề của kỳ thi không còn dùng được (đã xóa hoặc không còn câu nào)."
                    description={<>Tới giờ mở, kỳ thi sẽ tự hủy. <Link to={`/teacher/exams/${session.examId}`}>Sửa đề</Link> trước giờ mở, hoặc hủy kỳ thi này và tạo kỳ thi khác.</>}
                />
            )}

            {active && (
                <section className={styles.codePanel} aria-labelledby="access-code-label">
                    <div className={styles.codeMain}>
                        <div id="access-code-label" className={styles.label}>Mã tham gia</div>
                        <span className={styles.bigCode}>{session.accessCode}</span>
                        <span className={session.joinOpen ? styles.muted : styles.warning}>
                            {!session.joinOpen
                                ? 'Đã khóa: học sinh mới không vào được.'
                                : forClass
                                    ? 'Học sinh trong lớp vào thẳng, không cần mã. Người ngoài lớp có mã cũng không vào được.'
                                    : 'Học sinh đang vào được bằng mã hoặc link.'}
                        </span>
                    </div>
                    <Flex wrap align="center" gap={8}>
                        <Button
                            type="primary"
                            icon={copied === 'code' ? <CheckOutlined /> : <CopyOutlined />}
                            aria-label="Sao chép mã tham gia"
                            className={copied === 'code' ? styles.copied : undefined}
                            onClick={() => void copy('code')}
                        >
                            {copied === 'code' ? 'Đã chép' : 'Chép mã'}
                        </Button>
                        <Button
                            icon={copied === 'link' ? <CheckOutlined /> : <LinkOutlined />}
                            aria-label="Sao chép link tham gia"
                            title={joinLink}
                            className={copied === 'link' ? styles.copied : undefined}
                            onClick={() => void copy('link')}
                        >
                            {copied === 'link' ? 'Đã chép' : 'Chép link'}
                        </Button>
                        <Button
                            disabled={action.isPending}
                            onClick={() => action.mutate({
                                run: () => setJoinOpen(session.id, !session.joinOpen),
                                successMessage: session.joinOpen ? 'Đã khóa tham gia' : 'Đã mở lại tham gia',
                            })}
                        >
                            {session.joinOpen ? 'Khóa tham gia' : 'Mở lại tham gia'}
                        </Button>
                    </Flex>
                </section>
            )}

            {/* Chưa mở thì cần soát lịch thi trước; mở rồi thì điểm và tình trạng nộp bài quan trọng hơn. */}
            {session.status === 'SCHEDULED' && info}
            {session.status !== 'CANCELLED' && <SessionResults session={session} />}
            {session.status !== 'SCHEDULED' && info}
        </Flex>
    );
}
