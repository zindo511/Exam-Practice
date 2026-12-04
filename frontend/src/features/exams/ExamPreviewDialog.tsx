import { useState } from 'react';
import { Button, Input, Modal, Switch } from 'antd';
import { MathText } from '../../shared/math/MathText';
import { QuestionImage } from '../../shared/QuestionImage';
import { AcceptedAnswers } from '../questions/QuestionOptions';
import type { DraftQuestion } from './examQuestions';
import styles from './ExamPreviewDialog.module.css';

const LETTERS = 'ABCDEF';

type Props = {
    title: string;
    durationMinutes: number | null;
    /** Câu đang soạn, kể cả thay đổi chưa lưu. */
    questions: DraftQuestion[];
    onClose: () => void;
};

/**
 * Xem đề như học sinh thấy: từng câu một, hình cỡ thật, chọn thử đáp án. Chỉ chạy trên giao diện, không lưu
 * gì và không có đồng hồ; bật "Hiện đáp án đúng" để rà đáp án.
 */
export function ExamPreviewDialog({ title, durationMinutes, questions, onClose }: Props) {
    const [current, setCurrent] = useState(0);
    /** Lựa chọn (câu trắc nghiệm) hoặc text đã gõ (câu trả lời ngắn) theo ID câu. */
    const [picked, setPicked] = useState<Record<number, number | string>>({});
    const [showAnswers, setShowAnswers] = useState(false);
    const total = questions.length;
    const question = questions[Math.min(current, total - 1)];

    return (
        <Modal
            open
            width={1000}
            title={(
                <div className={styles.head}>
                    <div>
                        <div className={styles.title}>{title}</div>
                        <div className={styles.muted}>
                            Xem trước như học sinh thấy · {total} câu
                            {durationMinutes !== null && ` · ${durationMinutes} phút`} · không lưu đáp án
                        </div>
                    </div>
                    <label className={styles.switch}>
                        <Switch checked={showAnswers} onChange={setShowAnswers} />
                        Hiện đáp án đúng
                    </label>
                </div>
            )}
            footer={<Button size="large" onClick={onClose}>Đóng</Button>}
            onCancel={onClose}
        >
            {question === undefined ? (
                <p className={styles.muted}>Đề chưa có câu nào để xem trước.</p>
            ) : (
                <div className={styles.body}>
                    <section className={styles.questionCard} aria-labelledby="preview-question">
                        <div className={styles.number}>Câu {current + 1} trên {total}</div>
                        <p id="preview-question" className={styles.content}><MathText text={question.content} /></p>
                        <QuestionImage url={question.imageUrl} alt={`Hình của câu ${current + 1}`} />
                        {question.type === 'SHORT_ANSWER' ? (
                            <div className={styles.options}>
                                <Input
                                    size="large"
                                    aria-labelledby="preview-question"
                                    placeholder="Gõ câu trả lời"
                                    value={typeof picked[question.id] === 'string' ? picked[question.id] as string : ''}
                                    onChange={(event) => setPicked((p) => ({ ...p, [question.id]: event.target.value }))}
                                />
                                {showAnswers && question.acceptedAnswers !== null && (
                                    <AcceptedAnswers answers={question.acceptedAnswers} />
                                )}
                            </div>
                        ) : (
                            <div role="radiogroup" aria-labelledby="preview-question" className={styles.options}>
                                {question.options.map((option, index) => {
                                    const checked = picked[question.id] === index;
                                    const correct = showAnswers && index === question.correctOption;
                                    return (
                                        <label
                                            key={index}
                                            className={[
                                                styles.option,
                                                checked ? styles.optionChecked : '',
                                                correct ? styles.optionCorrect : '',
                                            ].join(' ')}
                                        >
                                            <input
                                                type="radio"
                                                name={`preview-${question.id}`}
                                                checked={checked}
                                                onChange={() => setPicked((p) => ({ ...p, [question.id]: index }))}
                                            />
                                            <span className={styles.letter}>{LETTERS[index]}</span>
                                            <span className={styles.optionText}><MathText text={option} /></span>
                                            {correct && <span className={styles.correctNote}>Đáp án đúng</span>}
                                        </label>
                                    );
                                })}
                            </div>
                        )}
                        <div className={styles.nav}>
                            <Button disabled={current === 0} onClick={() => setCurrent(current - 1)}>Câu trước</Button>
                            <Button disabled={current >= total - 1} onClick={() => setCurrent(current + 1)}>Câu tiếp</Button>
                        </div>
                    </section>
                    <nav aria-label="Danh sách câu" className={styles.palette}>
                        {questions.map((q, index) => (
                            <button
                                key={q.id}
                                type="button"
                                className={[
                                    styles.cell,
                                    picked[q.id] !== undefined && picked[q.id] !== '' ? styles.cellAnswered : '',
                                    index === current ? styles.cellCurrent : '',
                                ].join(' ')}
                                aria-current={index === current ? 'true' : undefined}
                                onClick={() => setCurrent(index)}
                            >
                                {index + 1}
                            </button>
                        ))}
                    </nav>
                </div>
            )}
        </Modal>
    );
}
