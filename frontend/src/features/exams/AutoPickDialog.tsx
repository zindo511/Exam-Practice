import { useState } from 'react';
import { Alert, Button, InputNumber, Modal, Select, Typography } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import {
    DIFFICULTIES, DIFFICULTY_LABELS, QUESTION_TYPE_LABELS, type Difficulty, type Question, type QuestionType,
} from '../questions/api';
import { useSubjects } from '../questions/subjects';
import { TopicSelect } from '../questions/TopicSelect';
import { autoPickQuestions, type AutoPickRule } from './api';
import styles from './AutoPickDialog.module.css';

type Props = {
    examId: number;
    /** Câu đang có trong đề (kể cả chưa lưu), không bốc lại. */
    excludeIds: number[];
    /** Số câu còn thêm được vào đề. */
    remaining: number;
    onClose: () => void;
    /** Câu vừa bốc, theo thứ tự dòng; màn soạn đề thêm vào cuối danh sách. */
    onPicked: (questions: Question[]) => void;
};

/** Dòng đang soạn; `topicId` rỗng là chưa chọn chuyên đề. */
type Row = { key: number; topicId: number | null; difficulty: Difficulty | null; type: QuestionType | null; count: number };

const MAX_RULES = 20;
const TYPES: QuestionType[] = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER'];

let nextKey = 0;
function newRow(): Row {
    nextKey += 1;
    return { key: nextKey, topicId: null, difficulty: null, type: null, count: 1 };
}

/**
 * Bốc câu theo ma trận (ADR-0035): mỗi dòng là chuyên đề, mức độ, loại câu và số câu. Câu bốc được thêm vào danh sách
 * đang soạn; giáo viên vẫn xem, đổi tay rồi mới lưu đề.
 */
export function AutoPickDialog({ examId, excludeIds, remaining, onClose, onPicked }: Props) {
    const subjects = useSubjects().data ?? [];
    const [rows, setRows] = useState<Row[]>(() => [newRow()]);
    const total = rows.reduce((sum, row) => sum + row.count, 0);
    const missingTopic = rows.some((row) => row.topicId === null);
    const tooMany = total > remaining;

    const pick = useMutation({
        mutationFn: () => autoPickQuestions(
            examId,
            rows.map((row): AutoPickRule => ({
                topicId: row.topicId ?? 0,
                difficulty: row.difficulty,
                type: row.type,
                count: row.count,
            })),
            excludeIds,
        ),
        onSuccess: onPicked,
    });

    function update(key: number, change: Partial<Row>): void {
        setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));
    }

    return (
        <Modal
            open
            centered
            width={820}
            title="Bốc câu theo ma trận"
            okText={`Bốc ${total} câu`}
            cancelText="Hủy"
            confirmLoading={pick.isPending}
            okButtonProps={{ disabled: missingTopic || tooMany || total === 0 }}
            onOk={() => pick.mutate()}
            onCancel={onClose}
            mask={{ closable: false }}
        >
            <Typography.Paragraph type="secondary" className={styles.intro}>
                Mỗi dòng bốc ngẫu nhiên số câu của một chuyên đề, không lấy câu đã có trong đề. Câu bốc được thêm vào cuối
                danh sách: bạn vẫn xem, đổi tay rồi mới lưu đề. Câu chưa phân loại không được bốc.
            </Typography.Paragraph>

            {subjects.length === 0 && (
                <Alert
                    type="info"
                    showIcon
                    className={styles.intro}
                    title="Chưa có chuyên đề nào. Tạo môn, chuyên đề và phân loại câu ở trang Ngân hàng câu hỏi trước."
                />
            )}

            <div className={styles.table} role="table" aria-label="Ma trận đề">
                <div className={styles.head} role="row">
                    <span role="columnheader">Chuyên đề</span>
                    <span role="columnheader">Mức độ</span>
                    <span role="columnheader">Loại câu</span>
                    <span role="columnheader">Số câu</span>
                    <span role="columnheader" className={styles.srOnly}>Xóa dòng</span>
                </div>
                {rows.map((row, index) => (
                    <div key={row.key} className={styles.row} role="row">
                        <TopicSelect
                            subjects={subjects}
                            value={row.topicId}
                            onChange={(topicId) => update(row.key, { topicId })}
                            allowClear={false}
                            aria-label={`Chuyên đề dòng ${index + 1}`}
                        />
                        <Select<Difficulty>
                            aria-label={`Mức độ dòng ${index + 1}`}
                            allowClear
                            placeholder="Mọi mức độ"
                            value={row.difficulty ?? undefined}
                            onChange={(difficulty) => update(row.key, { difficulty: difficulty ?? null })}
                            options={DIFFICULTIES.map((value) => ({ value, label: DIFFICULTY_LABELS[value] }))}
                        />
                        <Select<QuestionType>
                            aria-label={`Loại câu dòng ${index + 1}`}
                            allowClear
                            placeholder="Mọi loại"
                            value={row.type ?? undefined}
                            onChange={(type) => update(row.key, { type: type ?? null })}
                            options={TYPES.map((value) => ({ value, label: QUESTION_TYPE_LABELS[value] }))}
                        />
                        <InputNumber
                            aria-label={`Số câu dòng ${index + 1}`}
                            min={1}
                            max={100}
                            precision={0}
                            value={row.count}
                            onChange={(count) => update(row.key, { count: count ?? 1 })}
                        />
                        <Button
                            type="text"
                            icon={<DeleteOutlined />}
                            aria-label={`Xóa dòng ${index + 1}`}
                            disabled={rows.length === 1}
                            onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                        />
                    </div>
                ))}
            </div>

            <div className={styles.footer}>
                <Button
                    icon={<PlusOutlined />}
                    disabled={rows.length >= MAX_RULES}
                    onClick={() => setRows((current) => [...current, newRow()])}
                >
                    Thêm dòng
                </Button>
                <span className={tooMany ? styles.totalOver : styles.total}>
                    Tổng {total} câu · đề còn trống {remaining} câu
                </span>
            </div>

            {pick.error !== null && <Alert role="alert" type="error" showIcon className={styles.error} title={pick.error.message} />}
        </Modal>
    );
}
