import { Select } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { CLASSROOMS_KEY, listClassrooms } from './api';
import { classroomOptions, type NamedClass } from './classroomOptions';

/** Số lớp tối đa của một kỳ thi, khớp giới hạn của backend. */
const MAX_CLASSROOMS = 50;

type Props = {
    id?: string;
    value?: number[];
    onChange?: (value: number[]) => void;
    disabled?: boolean;
    className?: string;
    'aria-describedby'?: string;
    /** Lớp đang được giao; lớp đã lưu trữ không còn trong danh sách lớp nhưng vẫn phải hiện tên. */
    assigned?: NamedClass[];
};

/** Chọn một hoặc nhiều lớp của giáo viên; dùng được trong `Form.Item`. */
export function ClassroomSelect({ assigned = [], ...props }: Props) {
    const classrooms = useQuery({ queryKey: [...CLASSROOMS_KEY, false], queryFn: () => listClassrooms(false) });

    return (
        <Select<number[]>
            {...props}
            mode="multiple"
            maxCount={MAX_CLASSROOMS}
            placeholder="Chọn lớp"
            loading={classrooms.isPending}
            showSearch={{ optionFilterProp: 'label' }}
            options={classroomOptions(classrooms.data ?? [], assigned)}
            notFoundContent={classrooms.isPending
                ? 'Đang tải…'
                : classrooms.isError
                    ? classrooms.error.message
                    : classrooms.data.length === 0
                        ? <>Bạn chưa có lớp nào. <Link to="/teacher/classrooms">Đi tới trang Lớp học</Link></>
                        : 'Không có lớp nào phù hợp.'}
        />
    );
}
