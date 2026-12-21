import { useEffect } from 'react';
import { Tabs } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { PageHeader } from '../../shared/PageHeader';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { MyClassroomList } from '../my-classrooms/MyClassroomList';
import { joinSession, listMySessions, mySessionsKey } from './api';
import { HISTORY_STALE_MS, HistoryList } from './HistoryList';
import { JoinCodeForm } from './JoinCodeForm';
import { joinErrorText, needsClass } from './labels';
import styles from './MySessions.module.css';
import { CLASSES_PATH, CLASSES_TAB, HISTORY_TAB } from './nextStep';
import { UpcomingList } from './UpcomingList';

export function MySessionsPage() {
    useDocumentTitle('Kỳ thi của tôi');
    // Tab nằm trên URL để bấm "Quay lại" từ trang bài làm về đúng tab lịch sử.
    const [searchParams, setSearchParams] = useSearchParams();
    const param = searchParams.get('tab');
    const tab = param === HISTORY_TAB || param === CLASSES_TAB ? param : 'upcoming';

    // Tải sẵn trang đầu của cả hai tab: lần đầu đổi tab hiện ngay dữ liệu, không nháy khung chờ rồi mới ra bảng.
    const queryClient = useQueryClient();
    useEffect(() => {
        for (const scope of ['UPCOMING', 'PAST'] as const) {
            void queryClient.prefetchQuery({
                queryKey: mySessionsKey(scope, 0),
                queryFn: () => listMySessions(scope, 0),
                // Dữ liệu còn mới thì không tải lại mỗi lần quay về trang này.
                staleTime: scope === 'PAST' ? HISTORY_STALE_MS : 0,
            });
        }
    }, [queryClient]);

    return (
        <div className={styles.page}>
            <PageHeader title="Kỳ thi của tôi" />

            {/* Tab lớp có khung nhập mã lớp riêng; hiện một khung mã một lúc để không nhập nhầm chỗ. */}
            {tab !== CLASSES_TAB && <JoinSessionForm />}

            <Tabs
                activeKey={tab}
                onChange={(key) => setSearchParams(key === 'upcoming' ? {} : { tab: key }, { replace: true })}
                items={[
                    { key: 'upcoming', label: 'Sắp tới', children: <UpcomingList /> },
                    { key: HISTORY_TAB, label: 'Lịch sử điểm', children: <HistoryList /> },
                    { key: CLASSES_TAB, label: 'Lớp của tôi', children: <MyClassroomList /> },
                ]}
            />
        </div>
    );
}

/** Nhập mã giáo viên đưa; đúng thì vào thẳng phòng chờ. */
function JoinSessionForm() {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const join = useMutation({
        mutationFn: joinSession,
        onSuccess: (session) => {
            queryClient.setQueryData(['my-session', session.id], session);
            void queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
            navigate(`/student/sessions/${session.id}`);
        },
    });
    const error = join.error;

    return (
        <JoinCodeForm
            id="access-code"
            title="Tham gia kỳ thi"
            subtitle="Nhập mã 6 ký tự giáo viên cung cấp trước giờ thi."
            label="Mã tham gia"
            placeholder="Ví dụ: AB12CD"
            submitLabel="Tham gia"
            pending={join.isPending}
            error={error === null ? null : (
                <>
                    {joinErrorText(error)}
                    {needsClass(error) && <> <Link to={CLASSES_PATH}>Nhập mã lớp</Link></>}
                </>
            )}
            onReset={join.reset}
            onSubmit={(code) => join.mutate(code)}
        />
    );
}
