import { Button, Tag } from 'antd';
import styles from './Admin.module.css';

export type Teacher = { id: number; name: string };

/** Tên giáo viên trong bảng: bấm để chỉ xem đề, kỳ thi của người đó. */
export function TeacherLink({ id, name, onPick }: { id: number; name: string | null; onPick: (teacher: Teacher) => void }) {
    const label = name ?? `#${id}`;
    return (
        <Button type="link" size="small" className={styles.teacherLink} onClick={() => onPick({ id, name: label })}>
            {label}
        </Button>
    );
}

/** Thẻ bộ lọc giáo viên đang chọn, bấm × để bỏ. */
export function TeacherFilterTag({ teacher, onClear }: { teacher: Teacher | null; onClear: () => void }) {
    if (teacher === null) {
        return null;
    }
    return <Tag closable onClose={onClear} className={styles.teacherTag}>Giáo viên: {teacher.name}</Tag>;
}
