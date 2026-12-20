import { useState } from 'react';
import { Alert, Form, Modal, Segmented } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { classifyQuestions, DIFFICULTIES, DIFFICULTY_LABELS, type Difficulty, type Subject } from './api';
import { TopicSelect } from './TopicSelect';

type Props = {
    subjects: Subject[];
    questionIds: number[];
    onClose: () => void;
    onDone: () => void;
};

type DifficultyChoice = Difficulty | 'KEEP';

/**
 * Phân loại nhiều câu một lần (ADR-0035): chọn chuyên đề và/hoặc mức độ; phần để trống giữ nguyên giá trị của từng câu.
 */
export function ClassifyDialog({ subjects, questionIds, onClose, onDone }: Props) {
    const [topicId, setTopicId] = useState<number | null>(null);
    const [difficulty, setDifficulty] = useState<DifficultyChoice>('KEEP');
    const save = useMutation({
        mutationFn: () => classifyQuestions(questionIds, {
            ...(topicId !== null ? { topicId } : {}),
            ...(difficulty !== 'KEEP' ? { difficulty } : {}),
        }),
        onSuccess: onDone,
    });
    const nothing = topicId === null && difficulty === 'KEEP';

    return (
        <Modal
            open
            title={`Phân loại ${questionIds.length} câu`}
            okText="Phân loại"
            cancelText="Hủy"
            confirmLoading={save.isPending}
            okButtonProps={{ disabled: nothing }}
            onOk={() => save.mutate()}
            onCancel={onClose}
            mask={{ closable: false }}
        >
            <Form layout="vertical" requiredMark={false}>
                <Form.Item label="Chuyên đề" extra="Để trống thì giữ chuyên đề đang có của từng câu.">
                    <TopicSelect subjects={subjects} value={topicId} onChange={setTopicId} aria-label="Chuyên đề" />
                </Form.Item>
                <Form.Item label="Mức độ">
                    <Segmented<DifficultyChoice>
                        aria-label="Mức độ"
                        value={difficulty}
                        onChange={setDifficulty}
                        options={[
                            { value: 'KEEP', label: 'Giữ nguyên' },
                            ...DIFFICULTIES.map((value) => ({ value, label: DIFFICULTY_LABELS[value] })),
                        ]}
                    />
                </Form.Item>
                {save.error !== null && <Alert type="error" showIcon title={save.error.message} />}
            </Form>
        </Modal>
    );
}
