import { App, Switch } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getPreferences, NOTIFICATIONS_KEY, updatePreferences } from './api';
import styles from './NotificationBell.module.css';

const PREFERENCES_KEY = [...NOTIFICATIONS_KEY, 'preferences'];

/** Cuối khung chuông của học sinh: bật, tắt nhận email về kỳ thi. Chưa liên kết email thì chỉ dẫn cách liên kết. */
export function EmailPreference({ linkedEmail }: { linkedEmail: string | null }) {
    const { message } = App.useApp();
    const queryClient = useQueryClient();
    const preferences = useQuery({
        queryKey: PREFERENCES_KEY,
        queryFn: getPreferences,
        enabled: linkedEmail !== null,
    });
    const update = useMutation({
        mutationFn: updatePreferences,
        onSuccess: (saved) => queryClient.setQueryData(PREFERENCES_KEY, saved),
        onError: (error) => message.error(error.message),
    });

    if (linkedEmail === null) {
        return (
            <p className={styles.emailHint}>
                Liên kết email trong menu tài khoản để được báo qua email khi có kỳ thi mới.
            </p>
        );
    }
    return (
        <label className={styles.emailRow}>
            <span>Gửi email khi được giao hoặc hủy kỳ thi</span>
            <Switch
                size="small"
                checked={preferences.data?.emailEnabled ?? false}
                disabled={!preferences.isSuccess}
                loading={preferences.isPending || update.isPending}
                onChange={(emailEnabled) => update.mutate({ emailEnabled })}
            />
        </label>
    );
}
