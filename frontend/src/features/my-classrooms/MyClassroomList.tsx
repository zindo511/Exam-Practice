import { useEffect, useRef, useState } from 'react';
import { App, Skeleton } from 'antd';
import { ArrowRightOutlined, TeamOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { QueryError } from '../../shared/QueryError';
import { JoinCodeForm } from '../my-sessions/JoinCodeForm';
import styles from '../my-sessions/MySessions.module.css';
import { joinClassroom, listMyClassrooms, MY_CLASSROOMS_KEY } from './api';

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
                                <span className={styles.statusWarning}>
                                    <span aria-hidden="true" className={styles.statusDot} />
                                    Chờ giáo viên duyệt
                                </span>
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
