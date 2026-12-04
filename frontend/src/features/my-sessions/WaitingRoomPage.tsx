import { useEffect } from 'react';
import { Alert, App, Button, Flex, Result, Skeleton, Typography } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../shared/http';
import { listenEvents } from '../../shared/sse';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { enterFullscreen, exitFullscreen } from '../attempt/fullscreen';
import { formatDateTime, formatMaxAttempts, formatScore } from '../sessions/format';
import { getMySession, startAttempt, type MySession } from './api';
import { ATTEMPT_LABEL } from './labels';
import { MyAttemptList } from './MyAttemptList';
import styles from './MySessions.module.css';
import { canRetake, listPath, retakeLabel } from './nextStep';

export function WaitingRoomPage() {
    const id = Number(useParams().sessionId);
    const queryClient = useQueryClient();
    const session = useQuery({
        queryKey: ['my-session', id],
        queryFn: () => getMySession(id),
        enabled: Number.isInteger(id),
        // Thay đổi đến qua SSE bên dưới; không cần tải lại mỗi lần quay lại tab.
        refetchOnWindowFocus: false,
    });

    // Kỳ thi chưa mở: tải một lần ở trên, rồi chỉ nghe sự kiện, không hỏi lặp lại (ADR-0024). Có sự kiện
    // (exam_opened, exam_cancelled, exam_closed) thì tải lại một lần để có thời lượng và trạng thái mới.
    const waiting = session.data !== undefined && session.data.attemptId === null && session.data.status === 'SCHEDULED';
    useEffect(() => {
        if (!waiting) {
            return undefined;
        }
        const controller = new AbortController();
        void listenEvents(`/api/exam/my-sessions/${id}/events`, () => {
            controller.abort();
            void queryClient.invalidateQueries({ queryKey: ['my-session', id] });
            void queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
        }, controller.signal);
        return () => controller.abort();
    }, [waiting, id, queryClient]);

    const notFound = !Number.isInteger(id)
        || (session.error instanceof ApiError && session.error.code === 'SESSION_NOT_FOUND');
    if (notFound) {
        return (
            <Result
                status="404"
                title="Không tìm thấy kỳ thi"
                subTitle="Bạn chưa tham gia kỳ thi này. Nhập mã giáo viên đưa để tham gia."
                extra={<Link to="/student">Về Kỳ thi của tôi</Link>}
            />
        );
    }
    if (session.data === undefined) {
        if (session.isError) {
            return (
                <Alert
                    type="error"
                    showIcon
                    title={session.error.message}
                    action={<Button onClick={() => void session.refetch()}>Thử lại</Button>}
                />
            );
        }
        return <Skeleton active paragraph={{ rows: 6 }} />;
    }
    return <WaitingRoom session={session.data} />;
}

function WaitingRoom({ session }: { session: MySession }) {
    useDocumentTitle(`${session.title} – Phòng chờ`);
    const { modal } = App.useApp();
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    const start = useMutation({
        mutationFn: () => startAttempt(session.id),
        onSuccess: (attempt) => {
            void queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
            void queryClient.invalidateQueries({ queryKey: ['my-session', session.id] });
            void queryClient.invalidateQueries({ queryKey: ['my-attempts', session.id] });
            navigate(`/student/attempts/${attempt.id}`);
        },
        onError: (error) => {
            exitFullscreen();
            // Đã bắt đầu ở tab khác, đã hết lượt hoặc kỳ thi vừa đóng: tải lại để thấy nút đúng.
            if (error instanceof ApiError
                && (error.code === 'ATTEMPT_ALREADY_STARTED'
                    || error.code === 'ATTEMPT_LIMIT_REACHED'
                    || error.code === 'SESSION_NOT_OPEN')) {
                void queryClient.invalidateQueries({ queryKey: ['my-session', session.id] });
            }
        },
    });

    const retake = canRetake(session);

    function confirmStart(): void {
        modal.confirm({
            title: retake ? `Bắt đầu lần ${session.attemptCount + 1}?` : 'Bắt đầu làm bài?',
            content: session.durationMinutes === null
                ? 'Đồng hồ bắt đầu chạy ngay và không dừng lại.'
                : `Bạn có ${session.durationMinutes} phút. Đồng hồ bắt đầu chạy ngay và không dừng lại.`,
            okText: 'Bắt đầu',
            cancelText: 'Chưa',
            onOk: () => {
                // Vào toàn màn hình ngay trong lúc bấm; trang làm bài mở trong cùng tab nên vẫn giữ toàn màn hình.
                if (session.proctored) {
                    enterFullscreen();
                }
                return start.mutateAsync().catch(() => undefined);
            },
        });
    }

    return (
        <Flex vertical gap={24}>
            <Link to={listPath(session)}>Kỳ thi của tôi</Link>
            <Typography.Title level={1} className={styles.heading}>{session.title}</Typography.Title>

            <section className={styles.roomPanel} aria-live="polite">
                <RoomState session={session} />
                {session.attemptId === null && session.status === 'OPEN' && (
                    <Button type="primary" size="large" loading={start.isPending} onClick={confirmStart}>
                        Bắt đầu làm bài
                    </Button>
                )}
                {retake && (
                    <Button type="primary" size="large" loading={start.isPending} onClick={confirmStart}>
                        {retakeLabel(session)}
                    </Button>
                )}
                {session.attemptId !== null && (
                    <Link
                        to={`/student/attempts/${session.attemptId}`}
                        className={session.attemptStatus === 'IN_PROGRESS' ? styles.primaryLink : styles.secondaryLink}
                        onClick={session.attemptStatus === 'IN_PROGRESS' && session.proctored ? enterFullscreen : undefined}
                    >
                        {session.attemptStatus === 'IN_PROGRESS'
                            ? 'Tiếp tục làm bài'
                            : session.attemptCount > 1 ? 'Xem bài làm lần mới nhất' : 'Xem bài làm'}
                    </Link>
                )}
                {start.error !== null && <Alert type="error" showIcon title={start.error.message} />}
            </section>

            <div className={styles.roomColumns}>
                <section className={styles.panel} aria-labelledby="info-title">
                    <Typography.Title level={2} id="info-title" className={styles.sectionTitle}>Thông tin kỳ thi</Typography.Title>
                    <dl className={styles.facts}>
                        <dt>Giờ mở</dt>
                        <dd>{formatDateTime(session.startAt)}</dd>
                        <dt>Giờ đóng</dt>
                        <dd>{formatDateTime(session.endAt)}</dd>
                        <dt>Thời gian làm bài</dt>
                        <dd>{session.durationMinutes === null ? 'Biết khi kỳ thi mở' : `${session.durationMinutes} phút`}</dd>
                        <dt>Thang điểm</dt>
                        <dd>{session.maxScore}</dd>
                        <dt>Số lần làm bài</dt>
                        <dd>{formatMaxAttempts(session.maxAttempts)}</dd>
                    </dl>
                    {session.attemptCount > 1 && (
                        <>
                            <Typography.Title level={3} className={styles.sectionTitle}>Các lần đã làm</Typography.Title>
                            <MyAttemptList sessionId={session.id} maxScore={session.maxScore} />
                        </>
                    )}
                </section>
                <section className={styles.panel} aria-labelledby="rules-title">
                    <Typography.Title level={2} id="rules-title" className={styles.sectionTitle}>Luật làm bài</Typography.Title>
                    <ul className={styles.rules}>
                        {session.maxAttempts === 1 ? (
                            <li>Mỗi bạn chỉ được làm <strong>một lần</strong>.</li>
                        ) : (
                            <li>
                                Được làm <strong>{session.maxAttempts === 0 ? 'không giới hạn số lần' : `tối đa ${session.maxAttempts} lần`}</strong>
                                {' '}khi kỳ thi còn mở, mỗi lần làm xong mới được làm lần sau. Điểm tính là lần <strong>cao nhất</strong>.
                            </li>
                        )}
                        <li>Đồng hồ chạy từ lúc bấm "Bắt đầu" và không dừng lại, kể cả khi đóng trình duyệt.</li>
                        <li>Hạn chót không vượt quá giờ đóng kỳ thi; vào muộn thì có ít thời gian hơn.</li>
                        <li>Đáp án được <strong>tự lưu</strong> sau mỗi lần chọn. Hết giờ thì bài được tự nộp.</li>
                        {session.proctored && (
                            <li>Bài làm hiện <strong>toàn màn hình</strong>. Rời khỏi trang làm bài hoặc thoát toàn màn hình sẽ được ghi lại cho giáo viên.</li>
                        )}
                    </ul>
                </section>
            </div>
        </Flex>
    );
}

function RoomState({ session }: { session: MySession }) {
    if (session.attemptStatus !== null) {
        const finished = session.attemptStatus !== 'IN_PROGRESS';
        return (
            <div>
                <div className={styles.roomTitle}>{ATTEMPT_LABEL[session.attemptStatus]}</div>
                {finished && session.score !== null && (
                    <div>
                        {session.attemptCount > 1 ? `Điểm cao nhất sau ${session.attemptCount} lần ` : 'Điểm '}
                        <strong>{formatScore(session.score)}</strong>/{session.maxScore}, đúng {session.correctCount} câu.
                    </div>
                )}
                {finished && session.score === null && <div className={styles.muted}>Giáo viên chưa công bố điểm.</div>}
            </div>
        );
    }
    switch (session.status) {
        case 'SCHEDULED':
            return (
                <div>
                    <div className={styles.roomTitle}>Kỳ thi chưa mở</div>
                    <div className={styles.muted}>
                        Kỳ thi mở lúc {formatDateTime(session.startAt)}, hoặc sớm hơn nếu giáo viên mở. Cứ để trang này mở,
                        nút "Bắt đầu làm bài" sẽ tự hiện.
                    </div>
                </div>
            );
        case 'OPEN':
            return (
                <div>
                    <div className={styles.roomTitle}>Kỳ thi đã mở</div>
                    <div className={styles.muted}>Đọc luật làm bài bên dưới rồi bấm "Bắt đầu làm bài".</div>
                </div>
            );
        case 'CLOSED':
            return <div className={styles.roomTitle}>Kỳ thi đã kết thúc. Bạn không làm bài trong kỳ thi này.</div>;
        case 'CANCELLED':
            return <div className={styles.roomTitle}>Giáo viên đã hủy kỳ thi này.</div>;
    }
}
