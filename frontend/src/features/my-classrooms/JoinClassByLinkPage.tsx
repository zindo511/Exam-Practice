import { useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { FullPageSpin } from '../../shared/CenteredPage';
import { StatusView } from '../../shared/StatusView';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { CLASSES_PATH } from '../my-sessions/nextStep';
import { joinClassroom, MY_CLASSROOMS_KEY } from './api';

/** Link vào lớp `/join-class/:code` giáo viên gửi: xin vào lớp bằng mã trong link; đã trong lớp thì mở trang lớp. */
export function JoinClassByLinkPage() {
    useDocumentTitle('Vào lớp học');
    const { code = '' } = useParams();
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    const join = useMutation({
        mutationFn: joinClassroom,
        onSuccess: (classroom) => {
            void queryClient.invalidateQueries({ queryKey: MY_CLASSROOMS_KEY });
            if (classroom.pending) {
                return;
            }
            queryClient.setQueryData(['my-classroom', classroom.id], classroom);
            void queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
            navigate(`/student/classrooms/${classroom.id}`, { replace: true });
        },
    });

    // Gọi một lần: StrictMode chạy effect hai lần, mà mỗi lần mã sai đều bị tính vào giới hạn nhập sai.
    const started = useRef(false);
    const { mutate } = join;
    useEffect(() => {
        if (!started.current) {
            started.current = true;
            mutate(code.trim().toUpperCase());
        }
    }, [code, mutate]);

    if (join.error !== null) {
        return (
            <StatusView
                centered={false}
                status="warning"
                title="Không vào được lớp"
                subTitle={join.error.message}
                actionLabel="Về Lớp của tôi"
                to={CLASSES_PATH}
            />
        );
    }
    if (join.data?.pending) {
        return (
            <StatusView
                centered={false}
                title={`Đã gửi yêu cầu vào lớp ${join.data.name}`}
                subTitle="Giáo viên duyệt xong thì lớp và các kỳ thi của lớp hiện ở tab Lớp của tôi."
                actionLabel="Về Lớp của tôi"
                to={CLASSES_PATH}
            />
        );
    }
    return <FullPageSpin />;
}
