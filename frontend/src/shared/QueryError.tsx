import { Alert, Button } from 'antd';

type Props = {
    error: Error;
    /** Gọi lại API; có thì hiện nút "Thử lại". */
    onRetry?: () => void;
};

/** Lỗi tải dữ liệu: câu báo lỗi kèm nút thử lại, giống nhau ở mọi màn. */
export function QueryError({ error, onRetry }: Props) {
    return (
        <Alert
            type="error"
            showIcon
            title={error.message}
            action={onRetry === undefined ? undefined : <Button onClick={onRetry}>Thử lại</Button>}
        />
    );
}
