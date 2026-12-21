import { useEffect, useRef, useState } from 'react';
import { App, Button, Flex, Skeleton } from 'antd';
import { ArrowRightOutlined, TeamOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { QueryError } from '../../shared/QueryError';
import { JoinCodeForm } from '../my-sessions/JoinCodeForm';
import styles from '../my-sessions/MySessions.module.css';
import { cancelJoinRequest, joinClassroom, listMyClassrooms, MY_CLASSROOMS_KEY, type MyClassroom } from './api';

/** Lúc còn lớp chờ duyệt thì tự tải lại, để học sinh thấy ngay khi được duyệt. */
const PENDING_POLL_MS = 15_000;

/** Khung nhập mã lớp; mỗi lớp nhập một lần rồi chờ giáo viên duyệt. */
export function JoinClassForm() {
    const { message } = App.useApp();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    /** Số yêu cầu đã gửi; đổi `key` để ô mã trống lại sau mỗi lần gửi. */
    const [sent, setSent] = useState(0);
    const join = useMutation({
        mutationFn: joinClassroom,
        onSuccess: (classroom) => {
            void queryClient.invalidateQueries({ queryKey: MY_CLASSROOMS_KEY });
            if (classroom.pending) {
                setSent((count) => count + 1);
                message.success(`Đã gửi yêu cầu vào lớp ${classroom.name}, chờ giáo viên duyệt`);
                return;
            }
            queryClient.setQueryData(['my-classroom', classroom.id], classroom);
            // Vào lớp là thấy ngay các kỳ thi đã giao cho lớp.
            void queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
            message.success(`Bạn đang ở trong lớp ${classroom.name}`);
            navigate(`/student/classrooms/${classroom.id}`);
        },
    });

    return (
        <JoinCodeForm
            key={sent}
            id="class-code"
            title="Vào lớp học"
            subtitle="Nhập mã lớp 8 ký tự, giáo viên duyệt là vào lớp."
            label="Mã lớp"
            placeholder="Ví dụ: K7M2PQ9X"
            submitLabel="Vào lớp"
            pending={join.isPending}
            error={join.error?.message ?? null}
            onReset={join.reset}
            onSubmit={(code) => join.mutate(code)}
        />
    );
}

/** Tab "Lớp của tôi": mở từng lớp để xem kỳ thi được giao. */
export function MyClassroomList() {
    const { message, modal } = App.useApp();
    const classrooms = useQuery({
        queryKey: MY_CLASSROOMS_KEY,
        queryFn: listMyClassrooms,
        refetchInterval: (query) => (query.state.data?.some((c) => c.pending) ? PENDING_POLL_MS : false),
    });
    const data = classrooms.data;

    // Vừa được duyệt thì có thể đã có kỳ thi giao cho lớp: tải lại danh sách kỳ thi.
    const queryClient = useQueryClient();
    const pendingCount = data?.filter((classroom) => classroom.pending).length ?? 0;
    const lastPending = useRef(pendingCount);
    useEffect(() => {
        if (pendingCount < lastPending.current) {
            void queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
        }
        lastPending.current = pendingCount;
    }, [pendingCount, queryClient]);

    const cancel = useMutation({
        mutationFn: (classroom: MyClassroom) => cancelJoinRequest(classroom.id),
        // `void`: message trả về promise chờ thông báo tắt, để nguyên thì hộp thoại và danh sách đứng chờ theo.
        onSuccess: (_, classroom) => void message.success(`Đã hủy yêu cầu vào lớp ${classroom.name}`),
        onError: (error) => void message.error(error.message),
        // Lỗi thường là giáo viên vừa duyệt: tải lại để hiện đúng trạng thái.
        onSettled: () => queryClient.invalidateQueries({ queryKey: MY_CLASSROOMS_KEY }),
    });

    function confirmCancel(classroom: MyClassroom): void {
        modal.confirm({
            title: `Hủy yêu cầu vào lớp ${classroom.name}?`,
            content: 'Muốn vào lớp sau này thì nhập lại mã lớp.',
            okText: 'Hủy yêu cầu',
            okButtonProps: { danger: true },
            cancelText: 'Tiếp tục chờ',
            onOk: () => cancel.mutateAsync(classroom).catch(() => undefined),
        });
    }

    return (
        <section aria-label="Lớp của tôi" className={styles.page}>
            {classrooms.isError && <QueryError error={classrooms.error} onRetry={() => void classrooms.refetch()} />}
            {classrooms.isPending && <Skeleton active paragraph={{ rows: 3 }} />}
            {data !== undefined && data.length === 0 && (
                <div className={styles.emptyCard}>
                    <EmptyState
                        compact
                        icon={<TeamOutlined />}
                        title="Bạn chưa vào lớp nào"
                        description="Được giáo viên duyệt vào lớp rồi thì kỳ thi giáo viên giao cho lớp tự hiện ở đây, không cần nhập mã từng kỳ thi."
                    />
                </div>
            )}
            {data !== undefined && data.length > 0 && (
                <ul className={styles.list}>
                    {data.map((classroom) => (
                        <li key={classroom.id} className={styles.card}>
                            <div className={styles.cardBody}>
                                <div className={styles.cardTitle}>{classroom.name}</div>
                                {classroom.teacherName !== null && (
                                    <div className={styles.muted}>Giáo viên: {classroom.teacherName}</div>
                                )}
                            </div>
                            {classroom.pending ? (
                                <Flex wrap align="center" gap={8}>
                                    <span className={styles.statusWarning}>
                                        <span aria-hidden="true" className={styles.statusDot} />
                                        Chờ giáo viên duyệt
                                    </span>
                                    <Button
                                        type="text"
                                        danger
                                        aria-label={`Hủy yêu cầu vào lớp ${classroom.name}`}
                                        onClick={() => confirmCancel(classroom)}
                                    >
                                        Hủy yêu cầu
                                    </Button>
                                </Flex>
                            ) : (
                                <Link
                                    to={`/student/classrooms/${classroom.id}`}
                                    className={styles.secondaryLink}
                                    aria-label={`Xem kỳ thi của lớp ${classroom.name}`}
                                >
                                    <span>Xem kỳ thi</span>
                                    <ArrowRightOutlined aria-hidden="true" className={styles.linkArrow} />
                                </Link>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
