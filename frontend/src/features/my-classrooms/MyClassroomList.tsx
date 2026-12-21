import { App, Skeleton } from 'antd';
import { ArrowRightOutlined, TeamOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { QueryError } from '../../shared/QueryError';
import { JoinCodeForm } from '../my-sessions/JoinCodeForm';
import styles from '../my-sessions/MySessions.module.css';
import { joinClassroom, listMyClassrooms, MY_CLASSROOMS_KEY } from './api';

/** Khung nhập mã lớp; mỗi lớp nhập một lần, đúng thì mở luôn trang lớp. */
export function JoinClassForm() {
    const { message } = App.useApp();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const join = useMutation({
        mutationFn: joinClassroom,
        onSuccess: (classroom) => {
            queryClient.setQueryData(['my-classroom', classroom.id], classroom);
            void queryClient.invalidateQueries({ queryKey: MY_CLASSROOMS_KEY });
            // Vào lớp là thấy ngay các kỳ thi đã giao cho lớp.
            void queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
            message.success(`Đã vào lớp ${classroom.name}`);
            navigate(`/student/classrooms/${classroom.id}`);
        },
    });

    return (
        <JoinCodeForm
            id="class-code"
            title="Vào lớp học"
            subtitle="Nhập mã lớp 8 ký tự giáo viên gửi, mỗi lớp một lần."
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
    const classrooms = useQuery({ queryKey: MY_CLASSROOMS_KEY, queryFn: listMyClassrooms });
    const data = classrooms.data;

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
                        description="Vào lớp rồi thì kỳ thi giáo viên giao cho lớp tự hiện ở đây, không cần nhập mã từng kỳ thi."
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
                            <Link
                                to={`/student/classrooms/${classroom.id}`}
                                className={styles.secondaryLink}
                                aria-label={`Xem kỳ thi của lớp ${classroom.name}`}
                            >
                                <span>Xem kỳ thi</span>
                                <ArrowRightOutlined aria-hidden="true" className={styles.linkArrow} />
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
