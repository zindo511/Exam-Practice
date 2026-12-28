import { App } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../../shared/http';
import type { Session } from './api';

/** Mọi thao tác trả về kỳ thi mới; sai trạng thái (ví dụ job vừa mở kỳ thi) thì tải lại để thấy trạng thái thật. */
export function useSessionAction(session: Session) {
    const { message } = App.useApp();
    const queryClient = useQueryClient();
    return useMutation({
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
}
