import { useState } from 'react';
import { Alert, Button, Checkbox, Input, Modal } from 'antd';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ApiError } from '../../shared/http';
import { MathText } from '../../shared/math/MathText';
import { OptionImage } from '../../shared/QuestionImage';
import { isCorrectOption } from '../questions/optionKeys';
import { getQuestion, MAX_ACCEPTED_ANSWERS, MAX_ANSWER_LENGTH, updateQuestion } from '../questions/api';
import { TrueFalseInput } from '../attempt/TrueFalseInput';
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
    const multiple = question.type === 'MULTIPLE_CHOICE';
    const trueFalse = question.type === 'TRUE_FALSE';
    const [correctOption, setCorrectOption] = useState(question.correctOption ?? 0);
    const [correctOptions, setCorrectOptions] = useState<number[]>(question.correctOptions ?? []);
    const [correctFlags, setCorrectFlags] = useState<boolean[]>(question.correctFlags ?? []);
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
            const key: AnswerKeyInput = shortAnswer
                ? { acceptedAnswers: trimmed }
                : trueFalse ? { correctFlags } : multiple ? { correctOptions } : { correctOption };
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
            okButtonProps={{ disabled: (shortAnswer && answersError !== null) || (multiple && correctOptions.length === 0) }}
            onOk={() => save.mutate()}
            onCancel={onClose}
            mask={{ closable: false }}
        >
            <div className={styles.dialogBody}>
                <div className={styles.dialogQuestion}><MathText text={question.content} /></div>

                {trueFalse ? (
                    <div className={styles.choices}>
                        <div className={styles.fieldLabel}>Đáp án đúng của từng ý</div>
                        {/* Ý nào cũng phải có Đúng hoặc Sai, nên bấm lại nút đang chọn không bỏ chọn. */}
                        <TrueFalseInput
                            statements={question.options}
                            imageUrls={question.optionImageUrls}
                            value={correctFlags}
                            onChoose={(index, flag) => setCorrectFlags((old) => old.map((f, i) => (i === index ? flag : f)))}
                        />
                    </div>
                ) : shortAnswer ? (
                    <div className={styles.choices}>
                        <div className={styles.fieldLabel}>Đáp án chấp nhận được</div>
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
                        {answersError !== null && (
                            <div role="alert" className={styles.fieldError}>{answersError}</div>
                        )}
                    </div>
                ) : (
                    <fieldset className={styles.optionFieldset}>
                        <legend className={styles.fieldLabel}>{multiple ? 'Chọn mọi đáp án đúng' : 'Chọn đáp án đúng'}</legend>
                        <div className={styles.optionList}>
                            {question.options.map((option, index) => {
                                const checked = multiple ? correctOptions.includes(index) : correctOption === index;
                                const isCurrent = isCorrectOption(question, index);
                                return (
                                    <label
                                        key={index}
                                        className={checked ? styles.optionCardChecked : styles.optionCard}
                                    >
                                        <input
                                            type={multiple ? 'checkbox' : 'radio'}
                                            name={`answer-key-${question.id}`}
                                            value={index}
                                            checked={checked}
                                            onChange={() => (multiple
                                                ? setCorrectOptions((old) => (old.includes(index)
                                                    ? old.filter((o) => o !== index)
                                                    : [...old, index].sort((a, b) => a - b)))
                                                : setCorrectOption(index))}
                                            className={styles.optionInput}
                                        />
                                        <span aria-hidden="true" className={styles.optionLetter}>{LETTERS[index]}</span>
                                        <span className={styles.optionText}>
                                            <MathText text={option} />
                                            <OptionImage
                                                url={question.optionImageUrls?.[index] ?? null}
                                                alt={`Hình của lựa chọn ${LETTERS[index]}`}
                                                thumbnail
                                            />
                                        </span>
                                        {isCurrent && <span className={styles.currentBadge}>Đáp án hiện tại</span>}
                                    </label>
                                );
                            })}
                        </div>
                        {multiple && correctOptions.length === 0 && (
                            <div role="alert" className={styles.fieldError}>Chọn ít nhất một đáp án đúng</div>
                        )}
                    </fieldset>
                )}

                <p className={styles.note}>
                    Bài đã nộp được chấm lại ngay. Học sinh đang làm không thấy gì thay đổi, bài tự chấm theo đáp án mới
                    lúc nộp.
                </p>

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
