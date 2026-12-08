import { useState } from 'react';
import { FileTextOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { Button, Input, Modal, Switch } from 'antd';
import { EmptyState } from '../../shared/EmptyState';
import { ExplanationBox } from '../../shared/ExplanationBox';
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

function isAnswered(value: number | string | undefined): boolean {
    return value !== undefined && (typeof value === 'number' || value.trim() !== '');
}

function isPickedCorrect(question: DraftQuestion, value: number | string | undefined): boolean {
    if (!isAnswered(value)) {
        return false;
    }
    if (question.type === 'SINGLE_CHOICE') {
        return value === question.correctOption;
    }
    if (typeof value === 'string' && question.acceptedAnswers !== null) {
        const normalized = value.trim().toLowerCase();
        return question.acceptedAnswers.some((answer) => answer.trim().toLowerCase() === normalized);
    }
    return false;
}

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
    const answeredCount = questions.filter((q) => isAnswered(picked[q.id])).length;

    return (
        <Modal
            open
            centered
            width={1000}
            title={(
                <div className={styles.head}>
                    <div className={styles.headInfo}>
                        <div className={styles.title}>{title}</div>
                        <div className={styles.muted}>
                            Xem trước như học sinh thấy · {total} câu
                            {durationMinutes !== null && ` · ${durationMinutes} phút`} · không lưu đáp án
                        </div>
                    </div>
                        <label className={styles.switch}>
                            <Switch checked={showAnswers} onChange={setShowAnswers} />
                            Hiện đáp án và lời giải
                        </label>
                </div>
            )}
            footer={<Button onClick={onClose}>Đóng</Button>}
            onCancel={onClose}
        >
            {question === undefined ? (
                <EmptyState
                    compact
                    icon={<FileTextOutlined />}
                    title="Đề chưa có câu nào để xem trước."
                    description="Thêm câu hỏi vào đề rồi mở lại xem trước."
                />
            ) : (
                <div className={styles.body}>
                    <section className={styles.questionCard} aria-labelledby="preview-question">
                        <div className={styles.questionHead}>
                            <div className={styles.questionTop}>
                                <div className={styles.number}>Câu {current + 1} / {total}</div>
                            </div>
                            <p id="preview-question" className={styles.content}><MathText text={question.content} /></p>
                            <QuestionImage url={question.imageUrl} alt={`Hình của câu ${current + 1}`} />
                        </div>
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
                                            ].filter(Boolean).join(' ')}
                                        >
                                            <input
                                                type="radio"
                                                className={styles.optionInput}
                                                name={`preview-${question.id}`}
                                                checked={checked}
                                                onChange={() => setPicked((p) => ({ ...p, [question.id]: index }))}
                                            />
                                            <span aria-hidden="true" className={styles.letter}>{LETTERS[index]}</span>
                                            <span className={styles.optionText}><MathText text={option} /></span>
                                            {correct && <span className={styles.correctNote}>Đáp án đúng</span>}
                                        </label>
                                    );
                                })}
                            </div>
                        )}
                        {showAnswers && question.explanation !== null && (
                            <ExplanationBox text={question.explanation} />
                        )}
                        <div className={styles.nav}>
                            <Button
                                icon={<LeftOutlined />}
                                disabled={current === 0}
                                onClick={() => setCurrent(current - 1)}
                            >
                                Câu trước
                            </Button>
                            <Button
                                icon={<RightOutlined />}
                                iconPlacement="end"
                                disabled={current >= total - 1}
                                onClick={() => setCurrent(current + 1)}
                            >
                                Câu tiếp
                            </Button>
                        </div>
                    </section>
                    <aside className={styles.palettePanel}>
                        <div className={styles.paletteHead}>
                            <h2 className={styles.paletteTitle}>Danh sách câu</h2>
                            <div className={styles.paletteProgress}>Đã chọn <strong>{answeredCount}/{total}</strong></div>
                        </div>
                        <nav aria-label="Danh sách câu" className={styles.palette}>
                            {questions.map((q, index) => {
                                const value = picked[q.id];
                                const answered = isAnswered(value);
                                const correct = showAnswers && isPickedCorrect(q, value);
                                const here = index === current;
                                return (
                                    <button
                                        key={q.id}
                                        type="button"
                                        className={[
                                            styles.cell,
                                            correct ? styles.cellCorrect : answered ? styles.cellAnswered : '',
                                            here ? styles.cellCurrent : '',
                                        ].filter(Boolean).join(' ')}
                                        aria-label={`Câu ${index + 1}, ${answered ? (correct ? 'đã chọn, đúng' : 'đã chọn') : 'chưa chọn'}${here ? ', đang xem' : ''}`}
                                        aria-current={here ? 'true' : undefined}
                                        onClick={() => setCurrent(index)}
                                    >
                                        {index + 1}
                                    </button>
                                );
                            })}
                        </nav>
                        <div className={styles.legend}>
                            <div><span aria-hidden="true" className={styles.swatchAnswered} />Đã chọn</div>
                            <div><span aria-hidden="true" className={styles.swatch} />Chưa chọn</div>
                            <div><span aria-hidden="true" className={styles.swatchCurrent} />Câu đang xem</div>
                            {showAnswers && (
                                <div><span aria-hidden="true" className={styles.swatchCorrect} />Đáp án đúng</div>
                            )}
                        </div>
                    </aside>
                </div>
            )}
        </Modal>
    );
}
