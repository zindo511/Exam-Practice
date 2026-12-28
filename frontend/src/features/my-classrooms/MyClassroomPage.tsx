import { Tabs } from 'antd';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'react-router';
import { ApiError } from '../../shared/http';
import { ClassBanner } from '../../shared/ClassCover';
import { BackLink } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { PageSkeleton } from '../../shared/Skeletons';
import { StatusView } from '../../shared/StatusView';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { HistoryList } from '../my-sessions/HistoryList';
import styles from '../my-sessions/MySessions.module.css';
import { CLASSES_PATH, HISTORY_TAB } from '../my-sessions/nextStep';
import { UpcomingList } from '../my-sessions/UpcomingList';
import { getMyClassroom, MY_CLASSROOMS_KEY, type MyClassroom } from './api';

/** Trang một lớp của học sinh: các kỳ thi được giao, chia hai tab như "Kỳ thi của tôi". */
export function MyClassroomPage() {
    const id = Number(useParams().classroomId);
    const queryClient = useQueryClient();
    const classroom = useQuery({
        queryKey: ['my-classroom', id],
        queryFn: () => getMyClassroom(id),
        enabled: Number.isInteger(id),
        // Vào từ danh sách lớp thì hiện ngay dữ liệu đã có, trong lúc tải bản mới.
        placeholderData: () => queryClient.getQueryData<MyClassroom[]>(MY_CLASSROOMS_KEY)
            ?.find((item) => item.id === id && !item.pending),
    });
    useDocumentTitle(classroom.data?.name);
    const [searchParams, setSearchParams] = useSearchParams();
    const tab = searchParams.get('tab') === HISTORY_TAB ? HISTORY_TAB : 'upcoming';

    const notFound = !Number.isInteger(id)
        || (classroom.error instanceof ApiError && classroom.error.code === 'CLASSROOM_NOT_FOUND');
    if (notFound) {
        return (
            <StatusView
                centered={false}
                status="404"
                title="Không tìm thấy lớp học"
                subTitle="Bạn không ở trong lớp này, đang chờ giáo viên duyệt, hoặc lớp đã được lưu trữ."
                actionLabel="Về Lớp của tôi"
                to={CLASSES_PATH}
            />
        );
    }
    if (classroom.data === undefined) {
        if (classroom.isError) {
            return <QueryError error={classroom.error} onRetry={() => void classroom.refetch()} />;
        }
        return <PageSkeleton />;
    }

    const { name, teacherName } = classroom.data;
    return (
        <div className={styles.page}>
            <div className={styles.classHead}>
                <BackLink to={CLASSES_PATH} label="Lớp của tôi" />
                <ClassBanner id={id} name={name} detail={teacherName === null ? undefined : `Giáo viên: ${teacherName}`} />
            </div>
            <Tabs
                activeKey={tab}
                onChange={(key) => setSearchParams(key === HISTORY_TAB ? { tab: HISTORY_TAB } : {}, { replace: true })}
                items={[
                    { key: 'upcoming', label: 'Sắp tới', children: <UpcomingList classroomId={id} /> },
                    { key: HISTORY_TAB, label: 'Lịch sử điểm', children: <HistoryList classroomId={id} /> },
                ]}
            />
        </div>
    );
}
