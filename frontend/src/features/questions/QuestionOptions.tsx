import type { ReactNode } from 'react';
import { CheckCircleOutlined } from '@ant-design/icons';
import { MathText } from '../../shared/math/MathText';
import { OptionImage } from '../../shared/QuestionImage';
import { STATEMENT_LABELS } from './api';
import { isCorrectOption } from './optionKeys';
import styles from './QuestionOptions.module.css';

const LETTERS = 'ABCDEF';

/** Phần đáp án của một câu, đủ để hiển thị cho giáo viên. */
export type AnswerPart = {
    options: string[];
    correctOption: number | null;
    /** Câu nhiều đáp án (ADR-0033). */
    correctOptions?: number[] | null;
    /** Có giá trị là câu đúng sai (ADR-0034). */
    correctFlags?: (boolean | null)[] | null;
    /** Có giá trị là câu trả lời ngắn (ADR-0025). */
    acceptedAnswers: string[] | null;
    /** Hình của từng lựa chọn hay từng ý (ADR-0036); `null` là không có hình nào. */
    optionImageUrls?: (string | null)[] | null;
};

/**
 * Câu trắc nghiệm: các lựa chọn A, B, C…, đáp án đúng được tô màu và có dấu tích. Câu trả lời ngắn: các đáp án
 * chấp nhận được.
 */
export function QuestionOptions({ question }: { question: AnswerPart }) {
    if (question.acceptedAnswers !== null) {
        return <AcceptedAnswers answers={question.acceptedAnswers} />;
    }
    if (question.correctFlags != null) {
        return (
            <TrueFalseStatements
                statements={question.options}
                flags={question.correctFlags}
                imageUrls={question.optionImageUrls ?? null}
            />
        );
    }
    return (
        <div className={styles.options}>
            {question.options.map((option, index) => {
                const correct = isCorrectOption(question, index);
                return (
                    <span key={index} className={correct ? styles.correct : styles.option}>
                        <span className={styles.optionBody}>
                            {LETTERS[index]}. <MathText text={option} />
                            <OptionImage url={question.optionImageUrls?.[index] ?? null} alt={`Hình của lựa chọn ${LETTERS[index]}`} thumbnail />
                        </span>
                        {correct && (
                            <>
                                <CheckCircleOutlined aria-hidden="true" className={styles.correctIcon} />
                                <span className={styles.srOnly}> (đáp án đúng)</span>
                            </>
                        )}
                    </span>
                );
            })}
        </div>
    );
}

/** Các đáp án chấp nhận được của câu trả lời ngắn. */
export function AcceptedAnswers({ answers }: { answers: string[] }) {
    return (
        <div className={styles.acceptedRow}>
            <span className={styles.acceptedLabel}>Trả lời ngắn, đáp án:</span>
            {answers.map((answer, index) => (
                <span key={index} className={styles.correct}>
                    <MathText text={answer} />
                </span>
            ))}
        </div>
    );
}

/**
 * Bốn ý a), b), c), d) của câu đúng sai, mỗi ý kèm nhãn Đúng hoặc Sai (ADR-0034). Ý chưa chọn (`null`, khi đang
 * soạn) không có nhãn.
 */
export function TrueFalseStatements({ statements, flags, imageUrls = null, extra }: {
    statements: string[];
    flags: (boolean | null)[];
    imageUrls?: (string | null)[] | null;
    /** Phần thêm dưới chữ của từng ý, ví dụ ô gắn hình khi nhập nhiều câu. */
    extra?: (index: number) => ReactNode;
}) {
    return (
        <div className={styles.statements}>
            {statements.map((statement, index) => {
                const flag = flags[index] ?? null;
                return (
                    <span key={index} className={styles.statement}>
                        <span className={styles.optionBody}>
                            {STATEMENT_LABELS[index]}) <MathText text={statement} />
                            <OptionImage url={imageUrls?.[index] ?? null} alt={`Hình của ý ${STATEMENT_LABELS[index]}`} thumbnail />
                            {extra?.(index)}
                        </span>
                        {flag !== null && (
                            <span className={flag ? styles.flagTrue : styles.flagFalse}>{flag ? 'Đúng' : 'Sai'}</span>
                        )}
                    </span>
                );
            })}
        </div>
    );
}
