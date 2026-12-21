import { Select } from 'antd';
import type { Subject } from './api';
import { topicOptions } from './subjects';

type Props = {
    subjects: Subject[];
    value?: number | null;
    onChange?: (value: number | null) => void;
    placeholder?: string;
    allowClear?: boolean;
    id?: string;
    'aria-label'?: string;
};

/** Ô chọn chuyên đề, nhóm theo môn; gõ để tìm theo tên môn hoặc chuyên đề (ADR-0035). */
export function TopicSelect({ subjects, value, onChange, placeholder = 'Chọn chuyên đề', allowClear = true, ...rest }: Props) {
    const options = topicOptions(subjects);
    return (
        <Select<number | null>
            {...rest}
            showSearch={{
                filterOption: (input, option) => ((option as { search?: string } | undefined)?.search ?? '')
                    .includes(input.trim().toLowerCase()),
            }}
            allowClear={allowClear}
            placeholder={placeholder}
            value={value ?? null}
            onChange={(next) => onChange?.(next ?? null)}
            options={options}
            notFoundContent={options.length === 0 ? 'Chưa có chuyên đề. Tạo môn và chuyên đề ở trang Ngân hàng câu hỏi.' : undefined}
        />
    );
}
