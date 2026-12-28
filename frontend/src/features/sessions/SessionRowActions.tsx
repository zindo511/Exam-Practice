import { App, Button, Dropdown, type MenuProps } from 'antd';
import { EllipsisOutlined } from '@ant-design/icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { ApiError } from '../../shared/http';
import { cancelSession, closeSession, type Session } from './api';

/**
 * Menu "⋯" cuối mỗi dòng ở danh sách kỳ thi: đi nhanh tới tab, chép link tham gia, và thao tác kết thúc (hủy kỳ thi
 * chưa mở, kết thúc sớm kỳ thi đang mở) với cùng hộp xác nhận như trang chi tiết.
 */
export function SessionRowActions({ session }: { session: Session }) {
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const base = `/teacher/sessions/${session.id}`;

    const action = useMutation({
        mutationFn: ({ run }: { run: () => Promise<Session>; successMessage: string }) => run(),
        onSuccess: (updated, { successMessage }) => {
            queryClient.setQueryData(['session', session.id], updated);
            void queryClient.invalidateQueries({ queryKey: ['sessions'] });
            message.success(successMessage);
        },
        onError: (error) => {
            message.error(error.message);
            if (error instanceof ApiError && error.code === 'INVALID_SESSION_STATE') {
                void queryClient.invalidateQueries({ queryKey: ['sessions'] });
            }
        },
    });

    function confirm(title: string, content: string, okText: string, run: () => Promise<Session>, successMessage: string): void {
        modal.confirm({
            title,
            content,
            okText,
            okButtonProps: { danger: true },
            cancelText: 'Không',
            onOk: () => action.mutateAsync({ run, successMessage }).catch(() => undefined),
        });
    }

    async function copyLink(): Promise<void> {
        const link = `${window.location.origin}/join/${session.accessCode}`;
        try {
            await navigator.clipboard.writeText(link);
            message.success('Đã sao chép link tham gia');
        } catch {
            message.error(`Không sao chép được, hãy chép tay link: ${link}`);
        }
    }

    const active = session.status === 'SCHEDULED' || session.status === 'OPEN';
    const items: MenuProps['items'] = [
        { key: 'overview', label: 'Tổng quan', onClick: () => navigate(base) },
        { key: 'questions', label: 'Đề thi', onClick: () => navigate(`${base}/questions`) },
        { key: 'monitor', label: 'Giám sát', onClick: () => navigate(`${base}/monitor`) },
        { key: 'settings', label: 'Cài đặt', onClick: () => navigate(`${base}/settings`) },
        ...(active ? [
            { type: 'divider' as const },
            { key: 'link', label: 'Chép link tham gia', onClick: () => void copyLink() },
        ] : []),
        ...(session.status === 'SCHEDULED' ? [
            { type: 'divider' as const },
            {
                key: 'cancel',
                label: 'Hủy kỳ thi',
                danger: true,
                onClick: () => confirm(
                    'Hủy kỳ thi?',
                    'Mã tham gia hết hiệu lực. Không hoàn tác được.',
                    'Hủy kỳ thi',
                    () => cancelSession(session.id),
                    'Đã hủy kỳ thi',
                ),
            },
        ] : []),
        ...(session.status === 'OPEN' ? [
            { type: 'divider' as const },
            {
                key: 'close',
                label: 'Kết thúc sớm',
                danger: true,
                onClick: () => confirm(
                    'Kết thúc kỳ thi ngay?',
                    'Bài đang làm được chốt và chấm từ đáp án đã lưu. Không hoàn tác được.',
                    'Kết thúc',
                    () => closeSession(session.id),
                    'Đã kết thúc kỳ thi',
                ),
            },
        ] : []),
    ];

    return (
        <Dropdown trigger={['click']} placement="bottomRight" menu={{ items }}>
            <Button
                type="text"
                icon={<EllipsisOutlined />}
                aria-label={`Thao tác với kỳ thi ${session.title}`}
                loading={action.isPending}
            />
        </Dropdown>
    );
}
