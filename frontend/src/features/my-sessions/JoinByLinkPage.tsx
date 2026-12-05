import { useEffect, useRef } from 'react';
import { Button, Result, Spin } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { joinSession } from './api';
import { joinErrorText } from './labels';
import styles from './MySessions.module.css';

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
        return (
            <Result
                status="warning"
                title="Không vào được kỳ thi"
                subTitle={joinErrorText(join.error)}
                extra={<Button type="primary" onClick={() => navigate('/student')}>Về Kỳ thi của tôi</Button>}
            />
        );
    }
    return (
        <div className={styles.joinLoading}>
            <Spin size="large" />
        </div>
    );
}
