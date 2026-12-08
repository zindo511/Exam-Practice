import { useState } from 'react';
import { Alert, Checkbox, Input, Modal } from 'antd';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ExplanationBox } from '../../shared/ExplanationBox';
import { ApiError } from '../../shared/http';
import { MathText } from '../../shared/math/MathText';
import { getQuestion, MAX_EXPLANATION_LENGTH, updateQuestion } from '../questions/api';
import { bankExplanationInput, sameAsBank } from './adjustQuestion';
import { changeExplanation, type SessionQuestion } from './api';
import styles from './SessionQuestions.module.css';

type Props = {
    sessionId: number;
    question: SessionQuestion;
    onClose: () => void;
    /** `bankError` có giá trị khi kỳ thi đã lưu xong nhưng sửa câu gốc trong ngân hàng lỗi. */
    onDone: (question: SessionQuestion, bankError: string | null) => void;
};

/**
 * Thêm, sửa hoặc xóa lời giải của một câu trong kỳ thi đã mở/đóng (không chấm lại điểm). Cho phép chọn sửa luôn
 * câu gốc trong ngân hàng khi câu gốc còn tồn tại và giống bản trong kỳ thi.
 */
export function ExplanationDialog({ sessionId, question, onClose, onDone }: Props) {
    const [text, setText] = useState(question.explanation ?? '');
    const [syncBank, setSyncBank] = useState(true);

    const bank = useQuery({
        queryKey: ['question', question.sourceQuestionId],
        queryFn: () => getQuestion(question.sourceQuestionId),
        retry: false,
        gcTime: 0,
    });
    const bankQuestion = bank.data !== undefined && sameAsBank(question, bank.data) ? bank.data : null;
    const bankMatches = bankQuestion !== null;
    const bankNote = bank.isPending
        ? null
        : bank.error instanceof ApiError && bank.error.code === 'QUESTION_NOT_FOUND'
            ? 'Câu gốc đã bị xóa khỏi ngân hàng, chỉ sửa trong kỳ thi này.'
            : bank.isError
                ? 'Không tải được câu gốc trong ngân hàng, chỉ sửa trong kỳ thi này.'
                : bankMatches
                    ? null
                    : 'Câu gốc trong ngân hàng đã thay đổi từ lúc mở kỳ thi, hãy tự kiểm tra lại ở ngân hàng câu hỏi.';

    const trimmed = text.trim();
    const explanationValue = trimmed === '' ? null : trimmed;

    const save = useMutation({
        mutationFn: async () => {
            const updated = await changeExplanation(sessionId, question.id, explanationValue);
            let bankError: string | null = null;
            if (syncBank && bankQuestion !== null) {
                await updateQuestion(bankQuestion.id, bankExplanationInput(bankQuestion, explanationValue)).catch((e: unknown) => {
                    bankError = e instanceof Error ? e.message : 'Không sửa được câu gốc trong ngân hàng.';
                });
            }
            return { updated, bankError };
        },
        onSuccess: ({ updated, bankError }) => onDone(updated, bankError),
    });

    return (
        <Modal
            open
            title={`${question.explanation === null ? 'Thêm' : 'Sửa'} lời giải câu ${question.position}`}
            width={640}
            okText="Lưu lời giải"
            cancelText="Hủy"
            confirmLoading={save.isPending}
            onOk={() => save.mutate()}
            onCancel={onClose}
            mask={{ closable: false }}
        >
            <div className={styles.dialogBody}>
                <div className={styles.dialogQuestion}><MathText text={question.content} /></div>

                <div className={styles.choices}>
                    <label htmlFor="session-explanation" className={styles.fieldLabel}>Lời giải / Giải thích</label>
                    <Input.TextArea
                        id="session-explanation"
                        className={styles.countedTextarea}
                        autoFocus
                        autoSize={{ minRows: 3, maxRows: 10 }}
                        showCount
                        maxLength={MAX_EXPLANATION_LENGTH}
                        value={text}
                        placeholder="Nhập lời giải (hỗ trợ công thức LaTeX $...$). Để trống để xóa lời giải."
                        onChange={(e) => setText(e.target.value)}
                    />
                    <p className={styles.note}>
                        Tránh viết &ldquo;Chọn A&rdquo; vì đáp án có thể bị đảo; hãy giải thích trực tiếp giá trị hoặc nội dung
                        đáp án đúng. Sửa lời giải không chấm lại điểm và chỉ hiện cho học sinh khi kỳ thi mở đáp án.
                    </p>
                </div>

                {trimmed !== '' && <ExplanationBox text={text} />}

                {bankMatches && (
                    <Checkbox checked={syncBank} onChange={(e) => setSyncBank(e.target.checked)}>
                        Sửa luôn câu gốc trong ngân hàng (cho các đề và kỳ thi sau)
                    </Checkbox>
                )}
                {bankNote !== null && <p className={styles.note}>{bankNote}</p>}

                {save.error !== null && <Alert role="alert" type="error" showIcon title={save.error.message} />}
            </div>
        </Modal>
    );
}
