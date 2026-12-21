import { useEffect, useState } from 'react';
import { Alert, App, Button, Checkbox, Flex, Select, Skeleton } from 'antd';
import { CheckOutlined, CopyOutlined, LinkOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { ApiError } from '../../shared/http';
import { QueryError } from '../../shared/QueryError';
import { StatusView } from '../../shared/StatusView';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { sameClasses } from '../classrooms/classroomOptions';
import { ClassroomSelect } from '../classrooms/ClassroomSelect';
import {
    cancelSession,
    changeClassrooms,
    changeMaxAttempts,
    changeProctored,
    changeResultVisibility,
    changeShuffle,
    closeSession,
    getSession,
    openSession,
    setJoinOpen,
    type ResultVisibility,
    type Session,
} from './api';
import { formatDateTime, formatMaxAttempts, formatShuffle, PROCTORED_OPTIONS, VISIBILITY_OPTIONS } from './format';
import { MaxAttemptsInput } from './MaxAttemptsInput';
import { SessionResults } from './SessionResults';
import styles from './Sessions.module.css';
import { SessionHeader } from './SessionHeader';

/** Select của Ant Design không nhận giá trị boolean nên dùng 'on' / 'off'. */
const PROCTORED_SELECT_OPTIONS = PROCTORED_OPTIONS.map((option) => ({
    value: option.value ? 'on' as const : 'off' as const,
    label: option.label,
}));

export function SessionDetailPage() {
    const id = Number(useParams().sessionId);
    const session = useQuery({
        queryKey: ['session', id],
        queryFn: () => getSession(id),
        enabled: Number.isInteger(id),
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
        return <Skeleton active paragraph={{ rows: 8 }} />;
    }
    return <SessionDetail session={session.data} />;
}

function SessionDetail({ session }: { session: Session }) {
    useDocumentTitle(`${session.title} – Tổng quan`);
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    /** Bản nháp số lần làm bài; chỉ gửi khi bấm "Lưu", vì ô nhập số đổi theo từng phím. */
    const [maxAttempts, setMaxAttempts] = useState(session.maxAttempts);
    useEffect(() => setMaxAttempts(session.maxAttempts), [session.maxAttempts]);

    /** Bản nháp các lớp được giao; bấm "Lưu" mới gửi, để thêm bớt nhiều lớp trong một lần. */
    const assignedIds = session.classrooms.map((c) => c.id);
    const [classroomIds, setClassroomIds] = useState(assignedIds);
    const assignedKey = assignedIds.join();
    // Trang tự tải lại 10 giây một lần: chỉ đặt lại bản nháp khi danh sách trên server thật sự đổi.
    useEffect(() => setClassroomIds(assignedKey === '' ? [] : assignedKey.split(',').map(Number)), [assignedKey]);

    /** Mọi thao tác trả về kỳ thi mới; sai trạng thái (ví dụ job vừa mở kỳ thi) thì tải lại để thấy trạng thái thật. */
    const action = useMutation({
        mutationFn: ({ run }: { run: () => Promise<Session>; successMessage: string }) => run(),
        onSuccess: (updated, { successMessage }) => {
            queryClient.setQueryData(['session', session.id], updated);
            void queryClient.invalidateQueries({ queryKey: ['sessions'] });
            void queryClient.invalidateQueries({ queryKey: ['session-results', session.id] });
            message.success(successMessage);
        },
        onError: (error) => {
            message.error(error.message);
            if (error instanceof ApiError && error.code === 'INVALID_SESSION_STATE') {
                void queryClient.invalidateQueries({ queryKey: ['session', session.id] });
            }
        },
    });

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

            <div className={styles.overview}>
                <section className={styles.codePanel} aria-labelledby="access-code-label">
                    <div className={styles.codeMain}>
                        <div id="access-code-label" className={styles.label}>Mã tham gia</div>
                        <span className={styles.bigCode}>{session.accessCode}</span>
                        {active ? (
                            <span className={session.joinOpen ? styles.muted : styles.warning}>
                                {!session.joinOpen
                                    ? 'Đã khóa: học sinh mới không vào được.'
                                    : forClass
                                        ? 'Học sinh trong lớp vào thẳng, không cần mã. Người ngoài lớp có mã cũng không vào được.'
                                        : 'Học sinh đang vào được bằng mã hoặc link.'}
                            </span>
                        ) : (
                            <span className={styles.muted}>Mã không còn dùng được.</span>
                        )}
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
                        {active && (
                            <Button
                                disabled={action.isPending}
                                onClick={() => action.mutate({
                                    run: () => setJoinOpen(session.id, !session.joinOpen),
                                    successMessage: session.joinOpen ? 'Đã khóa tham gia' : 'Đã mở lại tham gia',
                                })}
                            >
                                {session.joinOpen ? 'Khóa tham gia' : 'Mở lại tham gia'}
                            </Button>
                        )}
                    </Flex>
                </section>

                <section className={styles.panel} aria-label="Thông tin kỳ thi">
                    <h2 className={styles.panelTitle}>Lịch thi</h2>
                    <dl className={styles.facts}>
                        <dt>Ai được thi</dt>
                        <dd>{forClass ? session.classrooms.map((c) => c.name).join(', ') : 'Ai có mã'}</dd>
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

                    <h2 className={styles.groupTitle}>Đề và điểm</h2>
                    <dl className={styles.facts}>
                        <dt>Đề</dt>
                        <dd><Link to={`/teacher/exams/${session.examId}`}>Xem đề gốc</Link></dd>
                        <dt>Thang điểm</dt>
                        <dd>{session.maxScore}</dd>
                        <dt>Số lần làm bài</dt>
                        <dd>{formatMaxAttempts(session.maxAttempts)}</dd>
                        <dt>Đảo đề</dt>
                        <dd>{formatShuffle(session.shuffleQuestions, session.shuffleOptions)}</dd>
                    </dl>
                </section>

                <section className={styles.panel} aria-labelledby="settings-title">
                    <h2 id="settings-title" className={styles.panelTitle}>Cài đặt</h2>
                    {forClass && active && (
                        <div className={styles.field}>
                            <label htmlFor="classrooms" className={styles.label}>Lớp được giao</label>
                            <Flex gap={8} align="flex-start" className={styles.visibility}>
                                <ClassroomSelect
                                    id="classrooms"
                                    aria-describedby="classrooms-help"
                                    className={styles.classrooms}
                                    value={classroomIds}
                                    assigned={session.classrooms}
                                    disabled={action.isPending}
                                    onChange={setClassroomIds}
                                />
                                {!sameClasses(classroomIds, assignedIds) && (
                                    <Button
                                        type="primary"
                                        loading={action.isPending}
                                        disabled={classroomIds.length === 0}
                                        onClick={() => action.mutate({
                                            run: () => changeClassrooms(session.id, classroomIds),
                                            successMessage: 'Đã cập nhật lớp được giao',
                                        })}
                                    >
                                        Lưu
                                    </Button>
                                )}
                            </Flex>
                            <span id="classrooms-help" className={styles.help}>
                                Phải còn ít nhất một lớp. Bỏ một lớp thì học sinh đã vào kỳ thi vẫn giữ chỗ.
                            </span>
                        </div>
                    )}
                    <div className={styles.field}>
                        <label htmlFor="result-visibility" className={styles.label}>Học sinh được xem sau khi thi</label>
                        <Select<ResultVisibility>
                            id="result-visibility"
                            aria-describedby="result-visibility-help"
                            className={styles.visibility}
                            value={session.resultVisibility}
                            options={VISIBILITY_OPTIONS}
                            popupMatchSelectWidth={false}
                            disabled={action.isPending}
                            onChange={(value) => action.mutate({
                                run: () => changeResultVisibility(session.id, value),
                                successMessage: 'Đã cập nhật chế độ xem sau khi thi',
                            })}
                        />
                        <span id="result-visibility-help" className={styles.help}>
                            Đổi bất cứ lúc nào, ví dụ công bố điểm sau khi chấm xong.
                        </span>
                    </div>
                    <div className={styles.field}>
                        <label htmlFor="proctored" className={styles.label}>Giám sát</label>
                        <Select<'on' | 'off'>
                            id="proctored"
                            aria-describedby="proctored-help"
                            className={styles.visibility}
                            value={session.proctored ? 'on' : 'off'}
                            options={PROCTORED_SELECT_OPTIONS}
                            popupMatchSelectWidth={false}
                            disabled={action.isPending}
                            onChange={(value) => action.mutate({
                                run: () => changeProctored(session.id, value === 'on'),
                                successMessage: value === 'on' ? 'Đã bật giám sát' : 'Đã tắt giám sát',
                            })}
                        />
                        <span id="proctored-help" className={styles.help}>
                            Đổi được cả khi học sinh đang làm bài; màn của học sinh theo sau tối đa 15 giây.
                        </span>
                    </div>
                    <div className={styles.field}>
                        <label htmlFor="max-attempts" className={styles.label}>Số lần làm bài</label>
                        <Flex gap={8} align="center" className={styles.visibility}>
                            <MaxAttemptsInput
                                id="max-attempts"
                                aria-describedby="max-attempts-help"
                                value={maxAttempts}
                                disabled={action.isPending}
                                onChange={setMaxAttempts}
                            />
                            {maxAttempts !== session.maxAttempts && (
                                <Button
                                    type="primary"
                                    loading={action.isPending}
                                    onClick={() => action.mutate({
                                        run: () => changeMaxAttempts(session.id, maxAttempts),
                                        successMessage: 'Đã cập nhật số lần làm bài',
                                    })}
                                >
                                    Lưu
                                </Button>
                            )}
                        </Flex>
                        <span id="max-attempts-help" className={styles.help}>
                            Học sinh làm lại được khi kỳ thi còn mở; điểm tính là lần cao nhất. Giảm số lần không xóa các lần đã làm.
                        </span>
                    </div>
                    <div className={styles.field}>
                        <span id="shuffle-label" className={styles.label}>Đảo đề</span>
                        <div role="group" aria-labelledby="shuffle-label" aria-describedby="shuffle-help" className={styles.shuffleGroup}>
                            <Checkbox
                                checked={session.shuffleQuestions}
                                disabled={action.isPending}
                                onChange={(event) => action.mutate({
                                    run: () => changeShuffle(session.id, event.target.checked, session.shuffleOptions),
                                    successMessage: event.target.checked ? 'Đã bật đảo câu hỏi' : 'Đã tắt đảo câu hỏi',
                                })}
                            >
                                Đảo thứ tự câu hỏi
                            </Checkbox>
                            <Checkbox
                                checked={session.shuffleOptions}
                                disabled={action.isPending}
                                onChange={(event) => action.mutate({
                                    run: () => changeShuffle(session.id, session.shuffleQuestions, event.target.checked),
                                    successMessage: event.target.checked ? 'Đã bật đảo đáp án trắc nghiệm' : 'Đã tắt đảo đáp án trắc nghiệm',
                                })}
                            >
                                Đảo thứ tự đáp án (chỉ áp dụng cho trắc nghiệm)
                            </Checkbox>
                        </div>
                        <span id="shuffle-help" className={styles.help}>
                            Áp dụng cho các lượt làm bài bắt đầu sau khi đổi; bài đang làm hoặc đã nộp giữ nguyên thứ tự ban đầu.
                        </span>
                    </div>
                </section>
            </div>

            {session.status !== 'CANCELLED' && <SessionResults session={session} />}
        </Flex>
    );
}
