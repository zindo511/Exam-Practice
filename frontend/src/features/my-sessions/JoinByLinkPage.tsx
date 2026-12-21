import { useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { FullPageSpin } from '../../shared/CenteredPage';
import { StatusView } from '../../shared/StatusView';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { joinSession } from './api';
import { joinErrorText, needsClass } from './labels';
import { CLASSES_PATH } from './nextStep';

/**
 * Link tham gia `/join/:code` giáo viên gửi: tham gia bằng mã trong link rồi vào thẳng phòng chờ, học sinh không
 * phải gõ mã. Chưa đăng nhập thì `RequireRole` đưa sang màn đăng nhập và quay lại đây sau khi đăng nhập.
 */
export function JoinByLinkPage() {
    useDocumentTitle('Tham gia kỳ thi');
    const { code = '' } = useParams();
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    const join = useMutation({
        mutationFn: joinSession,
        onSuccess: (session) => {
            queryClient.setQueryData(['my-session', session.id], session);
            void queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
            // Thay luôn link trong lịch sử, để bấm "Quay lại" ở phòng chờ không tham gia lại lần nữa.
            navigate(`/student/sessions/${session.id}`, { replace: true });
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
        const toClasses = needsClass(join.error);
        return (
            <StatusView
                centered={false}
                status="warning"
                title="Không vào được kỳ thi"
                subTitle={joinErrorText(join.error)}
                actionLabel={toClasses ? 'Nhập mã lớp' : 'Về Kỳ thi của tôi'}
                to={toClasses ? CLASSES_PATH : '/student'}
            />
        );
    }
    return <FullPageSpin />;
}
