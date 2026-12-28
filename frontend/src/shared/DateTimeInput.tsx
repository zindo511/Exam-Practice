import { DatePicker } from 'antd';
import dayjs from 'dayjs';
// Lịch hiện tháng, thứ bằng tiếng Việt và tuần bắt đầu từ thứ hai.
import 'dayjs/locale/vi';
import styles from './DateTimeInput.module.css';

/** Dạng đầu để hiện (giống ngày giờ ở cả trang); các dạng sau chỉ để nhận khi gõ tay cho nhanh. */
const FORMATS = ['HH:mm DD/MM/YYYY', 'H:mm D/M/YYYY', 'HH:mm D/M/YY'];

/** Màn cảm ứng: chọn trong lịch, không bật bàn phím ảo vì nó che mất lịch. */
const isTouch = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

type Props = {
    id?: string;
    /** Giờ địa phương, ví dụ "2026-11-26T14:30"; rỗng hoặc không có là chưa chọn. */
    value?: string;
    onChange?: (value: string) => void;
};

/**
 * Ô chọn ngày giờ, dùng trong `Form.Item`. Luôn hiện 24 giờ và ngày/tháng/năm; ô `datetime-local` của trình duyệt thì
 * hiện theo ngôn ngữ của máy (máy tiếng Anh ra tháng/ngày và AM/PM) nên dễ nhầm.
 */
export function DateTimeInput({ id, value, onChange }: Props) {
    return (
        <DatePicker
            id={id}
            className={styles.input}
            classNames={{ popup: { root: styles.popup } }}
            showTime={{ format: 'HH:mm' }}
            format={FORMATS}
            // Bấm ra ngoài là nhận giờ vừa chọn, không bắt bấm OK; nếu không thì giờ cũ quay lại mà khó nhận ra.
            needConfirm={false}
            inputReadOnly={isTouch()}
            value={value === undefined || value === '' ? null : dayjs(value)}
            onChange={(next) => onChange?.(next === null ? '' : next.format('YYYY-MM-DDTHH:mm'))}
        />
    );
}
