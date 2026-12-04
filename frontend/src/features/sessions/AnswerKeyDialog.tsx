import { useState } from 'react';
import { Alert, Button, Checkbox, Input, Modal, Radio, Typography } from 'antd';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ApiError } from '../../shared/http';
import { MathText } from '../../shared/math/MathText';
import { getQuestion, MAX_ACCEPTED_ANSWERS, MAX_ANSWER_LENGTH, updateQuestion } from '../questions/api';
import { bankInput, sameAsBank } from './adjustQuestion';
import { changeAnswerKey, type AnswerKeyInput, type Adjustment, type SessionQuestion } from './api';
import styles from './SessionQuestions.module.css';

const LETTERS = 'ABCDEF';

type Props = {
    sessionId: number;
    question: SessionQuestion;
    onClose: () => void;
    /** `bankError` có giá trị khi kỳ thi đã sửa xong nhưng sửa câu gốc trong ngân hàng lỗi. */
    onDone: (adjustment: Adjustment, bankError: string | null) => void;
};

/**
 * Sửa đáp án đúng của một câu trong kỳ thi (ADR-0027). Chỉ đổi đáp án, không đổi nội dung. Ô "Sửa luôn câu gốc"
 * chỉ hiện khi câu gốc còn trong ngân hàng và vẫn giống bản trong kỳ thi.
 */
export function AnswerKeyDialog({ sessionId, question, onClose, onDone }: Props) {
    const shortAnswer = question.type === 'SHORT_ANSWER';
    const [correctOption, setCorrectOption] = useState(question.correctOption ?? 0);
    const [answers, setAnswers] = useState<string[]>(question.acceptedAnswers ?? ['']);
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

    const trimmed = answers.map((answer) => answer.trim());
    const answersError = trimmed.some((answer) => answer === '')
        ? 'Nhập đáp án hoặc bỏ ô trống đi'
        : trimmed.some((answer) => answer.length > MAX_ANSWER_LENGTH)
            ? `Mỗi đáp án tối đa ${MAX_ANSWER_LENGTH} ký tự`
            : null;

    const save = useMutation({
        mutationFn: async () => {
            const key: AnswerKeyInput = shortAnswer ? { acceptedAnswers: trimmed } : { correctOption };
            const adjustment = await changeAnswerKey(sessionId, question.id, key);
            let bankError: string | null = null;
            if (syncBank && bankQuestion !== null) {
                // Kỳ thi đã sửa xong; câu gốc lỗi thì chỉ báo, không coi cả thao tác là lỗi.
                await updateQuestion(bankQuestion.id, bankInput(bankQuestion, key)).catch((e: unknown) => {
                    bankError = e instanceof Error ? e.message : 'Không sửa được câu gốc trong ngân hàng.';
                });
            }
            return { adjustment, bankError };
        },
        onSuccess: ({ adjustment, bankError }) => onDone(adjustment, bankError),
    });

    return (
        <Modal
            open
            title={`Sửa đáp án câu ${question.position}`}
            width={600}
            okText="Lưu và chấm lại"
            cancelText="Hủy"
            confirmLoading={save.isPending}
            okButtonProps={{ disabled: shortAnswer && answersError !== null }}
            onOk={() => save.mutate()}
            onCancel={onClose}
            mask={{ closable: false }}
        >
            <div className={styles.choices}>
                <div className={styles.content}><MathText text={question.content} /></div>

                {shortAnswer ? (
                    <>
                        <Typography.Text strong>Đáp án chấp nhận được</Typography.Text>
                        {answers.map((answer, index) => (
                            <div key={index} className={styles.answerRow}>
                                <Input
                                    aria-label={`Đáp án ${index + 1}`}
                                    value={answer}
                                    maxLength={MAX_ANSWER_LENGTH}
                                    onChange={(e) => setAnswers((old) => old.map((a, i) => (i === index ? e.target.value : a)))}
                                />
                                <Button
                                    type="text"
                                    danger
                                    disabled={answers.length <= 1}
                                    aria-label={`Bỏ đáp án ${index + 1}`}
                                    onClick={() => setAnswers((old) => old.filter((_, i) => i !== index))}
                                >
                                    Bỏ
                                </Button>
                            </div>
                        ))}
                        {answers.length < MAX_ACCEPTED_ANSWERS && (
                            <Button className={styles.addAnswer} onClick={() => setAnswers((old) => [...old, ''])}>
                                Thêm đáp án
                            </Button>
                        )}
                        {answersError !== null && <Typography.Text type="danger">{answersError}</Typography.Text>}
                    </>
                ) : (
                    <>
                        <Typography.Text strong>Chọn đáp án đúng</Typography.Text>
                        <Radio.Group
                            className={styles.choices}
                            value={correctOption}
                            onChange={(e) => setCorrectOption(e.target.value as number)}
                        >
                            {question.options.map((option, index) => (
                                <Radio key={index} value={index}>
                                    {LETTERS[index]}. <MathText text={option} />
                                    {index === question.correctOption && (
                                        <Typography.Text type="secondary"> (đáp án hiện tại)</Typography.Text>
                                    )}
                                </Radio>
                            ))}
                        </Radio.Group>
                    </>
                )}

                <Typography.Paragraph type="secondary">
                    Bài đã nộp được chấm lại ngay. Học sinh đang làm không thấy gì thay đổi, bài tự chấm theo đáp án mới
                    lúc nộp.
                </Typography.Paragraph>

                {bankMatches && (
                    <Checkbox checked={syncBank} onChange={(e) => setSyncBank(e.target.checked)}>
                        Sửa luôn câu gốc trong ngân hàng (cho các đề và kỳ thi sau)
                    </Checkbox>
                )}
                {bankNote !== null && <Typography.Text type="secondary">{bankNote}</Typography.Text>}

                {save.error !== null && <Alert type="error" showIcon title={save.error.message} />}
            </div>
        </Modal>
    );
}
