import { useEffect, useState } from 'react';
import { App, Button, Flex } from 'antd';
import { CheckOutlined, CopyOutlined, LinkOutlined } from '@ant-design/icons';
import type { Classroom } from './api';
import styles from '../sessions/Sessions.module.css';

type Props = {
    classroom: Classroom;
    pending: boolean;
    onToggleJoin: () => void;
    onChangeCode: () => void;
};

/** Mã lớp chữ to để đọc hoặc chiếu cho cả lớp, kèm nút chép mã, chép link, khóa và đổi mã. */
export function JoinCodePanel({ classroom, pending, onToggleJoin, onChangeCode }: Props) {
    const { message } = App.useApp();
    const [copied, setCopied] = useState<'code' | 'link' | null>(null);
    useEffect(() => {
        if (copied === null) {
            return undefined;
        }
        const timer = setTimeout(() => setCopied(null), 2000);
        return () => clearTimeout(timer);
    }, [copied]);

    // Link lấy theo địa chỉ đang mở, nên chạy trên máy hay trên server đều đúng.
    const joinLink = `${window.location.origin}/join-class/${classroom.joinCode}`;

    async function copy(kind: 'code' | 'link'): Promise<void> {
        const text = kind === 'code' ? classroom.joinCode : joinLink;
        try {
            await navigator.clipboard.writeText(text);
            setCopied(kind);
            message.success(kind === 'code' ? `Đã sao chép mã ${text}` : 'Đã sao chép link vào lớp');
        } catch {
            message.error(`Không sao chép được, hãy chép tay: ${text}`);
        }
    }

    return (
        <section className={styles.codePanel} aria-labelledby="class-code-label">
            <div className={styles.codeMain}>
                <div id="class-code-label" className={styles.label}>Mã lớp</div>
                <span className={styles.bigCode}>{classroom.joinCode}</span>
                <span className={classroom.joinOpen ? styles.muted : styles.warning}>
                    {classroom.joinOpen
                        ? 'Học sinh nhập mã này một lần, bạn duyệt rồi mới vào lớp.'
                        : 'Đã khóa: học sinh mới không xin vào lớp được.'}
                </span>
            </div>
            <Flex wrap align="center" gap={8}>
                <Button
                    type="primary"
                    icon={copied === 'code' ? <CheckOutlined /> : <CopyOutlined />}
                    aria-label="Sao chép mã lớp"
                    className={copied === 'code' ? styles.copied : undefined}
                    onClick={() => void copy('code')}
                >
                    {copied === 'code' ? 'Đã chép' : 'Chép mã'}
                </Button>
                <Button
                    icon={copied === 'link' ? <CheckOutlined /> : <LinkOutlined />}
                    aria-label="Sao chép link vào lớp"
                    title={joinLink}
                    className={copied === 'link' ? styles.copied : undefined}
                    onClick={() => void copy('link')}
                >
                    {copied === 'link' ? 'Đã chép' : 'Chép link'}
                </Button>
                <Button disabled={pending} onClick={onToggleJoin}>
                    {classroom.joinOpen ? 'Khóa vào lớp' : 'Mở lại vào lớp'}
                </Button>
                <Button disabled={pending} onClick={onChangeCode}>Đổi mã</Button>
            </Flex>
        </section>
    );
}
