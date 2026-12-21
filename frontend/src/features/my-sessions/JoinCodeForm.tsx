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

/** Khung nhập mã, cao cố định dù có lỗi hay không, dùng cho mã tham gia kỳ thi và mã lớp. Mã được đổi sang chữ hoa khi gõ. */
export function JoinCodeForm({
    id, title, subtitle, label, placeholder, submitLabel, pending, error, onReset, onSubmit,
}: Props) {
    const [code, setCode] = useState('');
    const [touched, setTouched] = useState(false);
    useEffect(() => onReset(), [code, onReset]);

    const trimmed = code.trim();
    const shownError = touched && trimmed === '' ? `Nhập ${label.toLowerCase()}` : error;
    const hintId = `${id}-hint`;

    return (
        <section className={styles.joinPanel} aria-labelledby={`${id}-title`}>
            <h2 id={`${id}-title`} className={styles.joinTitle}>{title}</h2>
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
                        aria-describedby={hintId}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                    />
                    <Button type="primary" size="large" htmlType="submit" loading={pending} className={styles.joinButton}>
                        {submitLabel}
                    </Button>
                </div>
                {/* Gợi ý và lỗi thay nhau ở cùng một chỗ, chừa sẵn hai dòng: báo lỗi thì phần dưới trang không bị đẩy xuống. */}
                <div id={hintId} className={styles.joinHint}>
                    {shownError === null
                        ? subtitle
                        : <div role="alert" className={styles.fieldError}>{shownError}</div>}
                </div>
            </form>
        </section>
    );
}
