import { CheckCircleOutlined } from '@ant-design/icons';
import { MathText } from '../../shared/math/MathText';
import { isCorrectOption } from './optionKeys';
import styles from './QuestionOptions.module.css';

const LETTERS = 'ABCDEF';

/** Phần đáp án của một câu, đủ để hiển thị cho giáo viên. */
export type AnswerPart = {
    options: string[];
    correctOption: number | null;
    /** Câu nhiều đáp án (ADR-0033). */
    correctOptions?: number[] | null;
    /** Có giá trị là câu trả lời ngắn (ADR-0025). */
    acceptedAnswers: string[] | null;
};

/**
 * Câu trắc nghiệm: các lựa chọn A, B, C…, đáp án đúng được tô màu và có dấu tích. Câu trả lời ngắn: các đáp án
 * chấp nhận được.
 */
export function QuestionOptions({ question }: { question: AnswerPart }) {
    if (question.acceptedAnswers !== null) {
        return <AcceptedAnswers answers={question.acceptedAnswers} />;
    }
    return (
        <div className={styles.options}>
            {question.options.map((option, index) => {
                const correct = isCorrectOption(question, index);
                return (
                    <span key={index} className={correct ? styles.correct : styles.option}>
                        <span className={styles.optionBody}>
                            {LETTERS[index]}. <MathText text={option} />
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
