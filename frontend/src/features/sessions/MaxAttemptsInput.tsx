import { useEffect, useState } from 'react';
import { InputNumber, Select, Space } from 'antd';
import { UNLIMITED_ATTEMPTS } from './format';
import styles from './Sessions.module.css';

type Mode = 'one' | 'custom' | 'unlimited';

const MODE_OPTIONS: { value: Mode; label: string }[] = [
    { value: 'one', label: 'Một lần' },
    { value: 'custom', label: 'Nhiều lần, tự đặt số lần' },
    { value: 'unlimited', label: 'Không giới hạn' },
];

type Props = {
    id?: string;
    'aria-describedby'?: string;
    /** 1–100, 0 là không giới hạn. */
    value?: number;
    onChange?: (value: number) => void;
    disabled?: boolean;
};

function modeOf(value: number): Mode {
    return value === UNLIMITED_ATTEMPTS ? 'unlimited' : value === 1 ? 'one' : 'custom';
}

/**
 * Chọn số lần mỗi học sinh được làm bài (ADR-0026): một lần, nhập số lần (2–100) hoặc không giới hạn. Dùng được
 * trong `Form.Item` (nhận `value` / `onChange`).
 */
export function MaxAttemptsInput({ id, 'aria-describedby': ariaDescribedBy, value = 1, onChange, disabled }: Props) {
    // Giữ chế độ riêng thay vì suy từ giá trị: đang gõ "10" thì có lúc giá trị là 1, ô số không được biến mất.
    const [mode, setMode] = useState<Mode>(modeOf(value));
    useEffect(() => {
        setMode((current) => (current === 'custom' && value >= 1 ? current : modeOf(value)));
    }, [value]);

    function changeMode(next: Mode): void {
        setMode(next);
        if (next === 'one') {
            onChange?.(1);
        } else if (next === 'unlimited') {
            onChange?.(UNLIMITED_ATTEMPTS);
        } else if (mode !== 'custom') {
            onChange?.(2);
        }
    }

    return (
        // Hai ô ghép thành một khối, cùng bề rộng tối đa với các ô chọn khác trong phần cài đặt.
        <Space.Compact block className={styles.attemptsCompact}>
            <Select<Mode>
                id={id}
                aria-describedby={ariaDescribedBy}
                value={mode}
                options={MODE_OPTIONS}
                className={styles.attemptsSelect}
                disabled={disabled}
                onChange={changeMode}
            />
            {mode === 'custom' && (
                <InputNumber<number>
                    aria-label="Số lần làm bài"
                    min={2}
                    max={100}
                    precision={0}
                    value={value}
                    suffix="lần"
                    // Không có nút tăng giảm: hiện ra khi rê chuột thì chiếm chỗ, đẩy số và chữ "lần" sát vào nhau.
                    controls={false}
                    className={styles.attemptsCount}
                    disabled={disabled}
                    // Xóa trắng ô thì giữ số cũ; số ngoài 2–100 được kéo về khi rời ô.
                    onChange={(next) => {
                        if (next !== null) {
                            onChange?.(next);
                        }
                    }}
                />
            )}
        </Space.Compact>
    );
}
