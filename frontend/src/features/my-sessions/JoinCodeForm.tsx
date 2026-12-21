import { useEffect, useState, type ReactNode } from 'react';
import { Button, Input } from 'antd';
import styles from './MySessions.module.css';

type Props = {
    /** Phân biệt hai khung mã trên cùng trang, dùng làm tiền tố cho id của ô nhập và dòng lỗi. */
    id: string;
    title: string;
    subtitle: string;
    /** Nhãn cho trình đọc màn hình, ví dụ "Mã tham gia". */
    label: string;
    placeholder: string;
    submitLabel: string;
    pending: boolean;
    /** Lỗi của lần gửi gần nhất; `null` là không có. */
    error: ReactNode;
    /** Sửa mã thì xóa lỗi cũ, để học sinh không tưởng mã mới cũng sai. */
    onReset: () => void;
    onSubmit: (code: string) => void;
};

/** Khung nhập mã, dùng cho mã tham gia kỳ thi và mã lớp. Mã được đổi sang chữ hoa khi gõ. */
export function JoinCodeForm({
    id, title, subtitle, label, placeholder, submitLabel, pending, error, onReset, onSubmit,
}: Props) {
    const [code, setCode] = useState('');
    const [touched, setTouched] = useState(false);
    useEffect(() => onReset(), [code, onReset]);

    const trimmed = code.trim();
    const shownError = touched && trimmed === '' ? `Nhập ${label.toLowerCase()}` : error;
    const errorId = `${id}-error`;

    return (
        <section className={styles.joinPanel} aria-labelledby={`${id}-title`}>
            <div className={styles.joinHead}>
                <div>
                    <h2 id={`${id}-title`} className={styles.joinTitle}>{title}</h2>
                    <p className={styles.joinSubtitle}>{subtitle}</p>
                </div>
            </div>
            <form
                className={styles.joinForm}
                noValidate
                onSubmit={(e) => {
                    e.preventDefault();
                    setTouched(true);
                    if (trimmed !== '') {
                        onSubmit(trimmed);
                    }
                }}
            >
                <div className={styles.joinControls}>
                    <label htmlFor={id} className={styles.srOnly}>{label}</label>
                    <Input
                        id={id}
                        size="large"
                        className={styles.codeInput}
                        maxLength={20}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder={placeholder}
                        value={code}
                        status={shownError === null ? undefined : 'error'}
                        aria-describedby={shownError === null ? undefined : errorId}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                    />
                    <Button type="primary" size="large" htmlType="submit" loading={pending} className={styles.joinButton}>
                        {submitLabel}
                    </Button>
                </div>
                {shownError !== null && (
                    <div id={errorId} role="alert" className={styles.fieldError}>{shownError}</div>
                )}
            </form>
        </section>
    );
}
