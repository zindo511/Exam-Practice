import { Radio } from 'antd';
import styles from './CreateSessionDialog.module.css';

export type Choice<T> = { value: T; title: string; description: string };

type Props<T> = {
    id?: string;
    value?: T;
    onChange?: (value: T) => void;
    options: Choice<T>[];
};

/** Nhóm radio hiện thành các thẻ có tiêu đề và mô tả ngắn; dùng được trong `Form.Item`. */
export function ChoiceCards<T extends string | boolean>({ id, value, onChange, options }: Props<T>) {
    return (
        <Radio.Group
            id={id}
            value={value}
            onChange={(event) => onChange?.(event.target.value as T)}
            className={styles.choices}
            style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${options.length > 2 ? 170 : 220}px, 1fr))` }}
        >
            {options.map((option) => (
                <Radio key={String(option.value)} value={option.value} className={styles.choice}>
                    <span className={styles.choiceTitle}>{option.title}</span>
                    <span className={styles.choiceDescription}>{option.description}</span>
                </Radio>
            ))}
        </Radio.Group>
    );
}
