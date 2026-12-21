import { useEffect, useState } from 'react';
import {
    CheckOutlined,
    CloseOutlined,
    FileTextOutlined,
    LeftOutlined,
    RightOutlined,
    UndoOutlined,
} from '@ant-design/icons';
import { Button, Input, Modal, Segmented, Switch } from 'antd';
import { EmptyState } from '../../shared/EmptyState';
import { ExplanationBox } from '../../shared/ExplanationBox';
import { MathText } from '../../shared/math/MathText';
import { OptionImage, QuestionImage } from '../../shared/QuestionImage';
import type { TrueFalseValue } from '../attempt/api';
import { chooseStatement, correctStatements, isAnswered, isTrueFalseValue } from '../attempt/answerState';
import { keyAction } from '../attempt/examKeys';
import { TrueFalseInput } from '../attempt/TrueFalseInput';
import { QUESTION_TYPE_LABELS } from '../questions/api';
import { isCorrectOption as isKeyOption } from '../questions/optionKeys';
import { AcceptedAnswers } from '../questions/QuestionOptions';
import type { DraftQuestion } from './examQuestions';
import styles from './ExamPreviewDialog.module.css';

const LETTERS = 'ABCDEF';

type ViewMode = 'single' | 'all';

type Props = {
    title: string;
    durationMinutes: number | null;
    /** Câu đang soạn, kể cả thay đổi chưa lưu. */
    questions: DraftQuestion[];
    onClose: () => void;
};

/** Lựa chọn (trắc nghiệm), các lựa chọn (nhiều đáp án), đúng sai từng ý hoặc text đã gõ (trả lời ngắn). */
type PreviewValue = number | number[] | TrueFalseValue | string;

function isPickedCorrect(question: DraftQuestion, value: PreviewValue | undefined): boolean {
    if (!isAnswered(value)) {
        return false;
    }
    if (question.type === 'SINGLE_CHOICE') {
        return value === question.correctOption;
    }
    if (question.type === 'TRUE_FALSE') {
        const correct = question.correctFlags ?? [];
        return isTrueFalseValue(value) && correctStatements(value.trueFalse, correct) === correct.length;
    }
    if (question.type === 'MULTIPLE_CHOICE') {
        // Đúng hết mới có điểm (ADR-0033).
        const correct = question.correctOptions ?? [];
        return Array.isArray(value) && value.length === correct.length && value.every((o) => correct.includes(o));
    }
    if (typeof value === 'string' && question.acceptedAnswers !== null) {
        const normalized = value.trim().toLowerCase();
        return question.acceptedAnswers.some((answer) => answer.trim().toLowerCase() === normalized);
    }
    return false;
}

/**
 * Xem trước đề thi ở hai chế độ: "Từng câu" (giống hệt màn làm bài của học sinh, chọn thử bằng chuột hoặc
 * phím tắt A–F, ← →) và "Toàn bộ đề" (cuộn liền mạch để giáo viên/admin rà nhanh cả đề, đáp án và lời giải).
 */
export function ExamPreviewDialog({ title, durationMinutes, questions, onClose }: Props) {
    const [viewMode, setViewMode] = useState<ViewMode>('single');
    const [current, setCurrent] = useState(0);
    /** Lựa chọn (câu trắc nghiệm) hoặc text đã gõ (câu trả lời ngắn) theo ID câu. */
    const [picked, setPicked] = useState<Record<number, PreviewValue>>({});
    const [showAnswers, setShowAnswers] = useState(false);

    const total = questions.length;
    const safeCurrent = total === 0 ? 0 : Math.min(current, total - 1);
    const question = questions[safeCurrent];
    const answeredCount = questions.filter((q) => isAnswered(picked[q.id])).length;
    const progressPct = total > 0 ? Math.round((answeredCount / total) * 100) : 0;

    // Phím tắt A–F chọn thử và ← → chuyển câu khi ở chế độ từng câu.
    useEffect(() => {
        if (viewMode !== 'single' || question === undefined) {
            return undefined;
        }
        function onKeyDown(event: KeyboardEvent): void {
            const target = event.target;
            if (target instanceof HTMLTextAreaElement || (target instanceof HTMLElement && target.isContentEditable)) {
                return;
            }
            const onRadio = target instanceof HTMLInputElement && target.type === 'radio';
            const onCheckbox = target instanceof HTMLInputElement && target.type === 'checkbox';
            if (target instanceof HTMLInputElement && !onRadio && !onCheckbox) {
                return;
            }
            const action = keyAction(event, question!.type === 'TRUE_FALSE' ? 0 : question!.options.length);
            if (action === null || (onRadio && action.kind === 'move')) {
                return;
            }
            event.preventDefault();
            if (action.kind === 'pick') {
                pickOption(question!, action.option);
            } else {
                setCurrent((index) => Math.min(total - 1, Math.max(0, index + action.delta)));
            }
        }
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [viewMode, question, total]);

    /** Câu nhiều đáp án: bấm lại lựa chọn đã chọn là bỏ chọn. */
    function pickOption(question: DraftQuestion, optionIndex: number): void {
        setPicked((prev) => {
            if (question.type !== 'MULTIPLE_CHOICE') {
                return { ...prev, [question.id]: optionIndex };
            }
            const old = prev[question.id];
            const chosen = Array.isArray(old) ? old : [];
            const next = chosen.includes(optionIndex)
                ? chosen.filter((o) => o !== optionIndex)
                : [...chosen, optionIndex].sort((a, b) => a - b);
            return { ...prev, [question.id]: next };
        });
    }

    function chooseTrueFalse(questionId: number, index: number, flag: boolean): void {
        setPicked((prev) => ({ ...prev, [questionId]: chooseStatement(prev[questionId], index, flag) }));
    }

    function typeShortAnswer(questionId: number, text: string): void {
        setPicked((prev) => ({ ...prev, [questionId]: text }));
    }

    function clearPicked(): void {
        setPicked({});
    }

    function openSingleAt(index: number): void {
        setCurrent(index);
        setViewMode('single');
    }

    return (
        <Modal
            open
            centered
            closable={false}
            footer={null}
            width={1080}
            classNames={{ container: styles.modalContainer, body: styles.modalBody }}
            onCancel={onClose}
        >
            <header className={styles.header}>
                <div className={styles.headerTop}>
                    <div className={styles.headerInfo}>
                        <h2 className={styles.title}>{title}</h2>
                        <div className={styles.meta}>
                            {total} câu{durationMinutes !== null ? `, ${durationMinutes} phút` : ''} (xem trước, không lưu đáp án)
                        </div>
                    </div>
                    <button
                        type="button"
                        className={styles.closeButton}
                        aria-label="Đóng xem trước"
                        onClick={onClose}
                    >
                        <CloseOutlined aria-hidden="true" />
                    </button>
                </div>
                {total > 0 && (
                    <div className={styles.toolbar}>
                        <Segmented<ViewMode>
                            size="small"
                            aria-label="Chế độ xem trước"
                            value={viewMode}
                            onChange={setViewMode}
                            options={[
                                { value: 'single', label: 'Từng câu' },
                                { value: 'all', label: 'Toàn bộ đề' },
                            ]}
                        />
                        <div className={styles.toolbarRight}>
                            <label className={showAnswers ? styles.answerToggleOn : styles.answerToggle}>
                                <Switch size="small" checked={showAnswers} onChange={setShowAnswers} />
                                <span>Hiện đáp án và lời giải</span>
                            </label>
                            {answeredCount > 0 && (
                                <button type="button" className={styles.resetButton} onClick={clearPicked}>
                                    <UndoOutlined aria-hidden="true" />
                                    <span>Xóa chọn thử</span>
                                </button>
                            )}
                        </div>
                    </div>
                )}
                {total > 0 && viewMode === 'single' && (
                    <div className={styles.progressTrack} aria-hidden="true">
                        <div className={styles.progressBar} style={{ width: `${progressPct}%` }} />
                    </div>
                )}
            </header>

            <div className={styles.workspace}>
                {question === undefined ? (
                    <div className={styles.emptyWrap}>
                        <EmptyState
                            compact
                            icon={<FileTextOutlined />}
                            title="Đề chưa có câu nào để xem trước."
                            description="Thêm câu hỏi vào đề rồi mở lại xem trước."
                        />
                    </div>
                ) : viewMode === 'single' ? (
                    <div className={styles.singleLayout}>
                        <div className={styles.questionColumn}>
                            <QuestionCard
                                question={question}
                                index={safeCurrent}
                                value={picked[question.id]}
                                showAnswers={showAnswers}
                                onPick={(optionIndex) => pickOption(question, optionIndex)}
                                onChoose={(index, flag) => chooseTrueFalse(question.id, index, flag)}
                                onType={(text) => typeShortAnswer(question.id, text)}
                            />
                            <div className={styles.navRow}>
                                <Button
                                    icon={<LeftOutlined />}
                                    disabled={safeCurrent === 0}
                                    onClick={() => setCurrent(safeCurrent - 1)}
                                >
                                    Câu trước
                                </Button>
                                <Button
                                    type={safeCurrent < total - 1 ? 'primary' : 'default'}
                                    icon={<RightOutlined />}
                                    iconPlacement="end"
                                    disabled={safeCurrent >= total - 1}
                                    onClick={() => setCurrent(safeCurrent + 1)}
                                >
                                    Câu tiếp
                                </Button>
                            </div>
                            <p className={styles.keyHint}>
                                {question.options.length > 0 && question.type !== 'TRUE_FALSE' ? (
                                    <>
                                        Phím tắt: <kbd>A</kbd>–<kbd>{LETTERS[question.options.length - 1]}</kbd> chọn thử,{' '}
                                        <kbd>←</kbd> <kbd>→</kbd> chuyển câu. Đáp án chọn thử không được lưu.
                                    </>
                                ) : (
                                    <>Phím tắt: <kbd>←</kbd> <kbd>→</kbd> chuyển câu. Đáp án gõ thử không được lưu.</>
                                )}
                            </p>
                        </div>

                        <aside className={styles.palettePanel}>
                            <div className={styles.paletteHead}>
                                <h3 className={styles.paletteTitle}>Danh sách câu</h3>
                                <div className={styles.paletteProgress}>Đã chọn <strong>{answeredCount}/{total}</strong></div>
                            </div>
                            <nav aria-label="Danh sách câu" className={styles.palette}>
                                {questions.map((q, index) => {
                                    const value = picked[q.id];
                                    const answered = isAnswered(value);
                                    const correct = showAnswers && answered && isPickedCorrect(q, value);
                                    const wrong = showAnswers && answered && !correct;
                                    const here = index === safeCurrent;
                                    const stateClass = correct
                                        ? styles.cellCorrect
                                        : wrong
                                            ? styles.cellWrong
                                            : answered
                                                ? styles.cellAnswered
                                                : styles.cell;
                                    return (
                                        <button
                                            key={q.id}
                                            type="button"
                                            className={here ? `${stateClass} ${styles.cellCurrent}` : stateClass}
                                            aria-label={`Câu ${index + 1}, ${answered ? (correct ? 'đã chọn, đúng' : wrong ? 'đã chọn, chưa đúng' : 'đã chọn') : 'chưa chọn'}${here ? ', đang xem' : ''}`}
                                            aria-current={here ? 'true' : undefined}
                                            onClick={() => setCurrent(index)}
                                        >
                                            {index + 1}
                                        </button>
                                    );
                                })}
                            </nav>
                            <div className={styles.legend}>
                                <div><span aria-hidden="true" className={styles.swatchCurrent} />Câu đang xem</div>
                                <div><span aria-hidden="true" className={styles.swatch} />Chưa chọn</div>
                                {!showAnswers && (
                                    <div><span aria-hidden="true" className={styles.swatchAnswered} />Đã chọn thử</div>
                                )}
                                {showAnswers && (
                                    <>
                                        <div><span aria-hidden="true" className={styles.swatchCorrect} />Chọn đúng</div>
                                        <div><span aria-hidden="true" className={styles.swatchWrong} />Chọn chưa đúng</div>
                                    </>
                                )}
                            </div>
                        </aside>
                    </div>
                ) : (
                    <div className={styles.allLayout}>
                        {questions.map((q, index) => (
                            <QuestionCard
                                key={q.id}
                                question={q}
                                index={index}
                                value={picked[q.id]}
                                showAnswers={showAnswers}
                                onPick={(optionIndex) => pickOption(q, optionIndex)}
                                onChoose={(index, flag) => chooseTrueFalse(q.id, index, flag)}
                                onType={(text) => typeShortAnswer(q.id, text)}
                                onInspectSingle={() => openSingleAt(index)}
                            />
                        ))}
                    </div>
                )}
            </div>
        </Modal>
    );
}

type QuestionCardProps = {
    question: DraftQuestion;
    index: number;
    value: PreviewValue | undefined;
    showAnswers: boolean;
    onPick: (optionIndex: number) => void;
    onChoose: (index: number, flag: boolean) => void;
    onType: (text: string) => void;
    onInspectSingle?: () => void;
};

function QuestionCard({
    question,
    index,
    value,
    showAnswers,
    onPick,
    onChoose,
    onType,
    onInspectSingle,
}: QuestionCardProps) {
    const headingId = `preview-q-${question.id}`;
    const shortValue = typeof value === 'string' ? value : '';
    const shortAnswered = isAnswered(value);
    const shortCorrect = showAnswers && shortAnswered && isPickedCorrect(question, value);
    const multiple = question.type === 'MULTIPLE_CHOICE';

    return (
        <section className={styles.questionCard} aria-labelledby={headingId}>
            <div className={styles.questionHead}>
                <div className={styles.questionTop}>
                    <div className={styles.questionHeading}>
                        <h3 className={styles.questionNumber}>Câu {index + 1}</h3>
                        <span className={styles.questionType}>
                            {QUESTION_TYPE_LABELS[question.type]}
                        </span>
                    </div>
                    {onInspectSingle !== undefined && (
                        <button type="button" className={styles.focusSingleButton} onClick={onInspectSingle}>
                            Xem riêng câu này
                        </button>
                    )}
                </div>
                <p id={headingId} className={styles.content}><MathText text={question.content} /></p>
                <QuestionImage url={question.imageUrl} alt={`Hình của câu ${index + 1}`} />
            </div>

            {question.type === 'TRUE_FALSE' ? (
                <div role="group" aria-labelledby={headingId}>
                    <TrueFalseInput
                        statements={question.options}
                        imageUrls={question.optionImageUrls ?? null}
                        value={isTrueFalseValue(value) ? value.trueFalse : null}
                        correctFlags={showAnswers ? question.correctFlags : null}
                        onChoose={onChoose}
                    />
                </div>
            ) : question.type === 'SHORT_ANSWER' ? (
                <div className={styles.shortAnswerBox}>
                    <Input
                        size="large"
                        aria-labelledby={headingId}
                        placeholder="Nhập câu trả lời thử"
                        value={shortValue}
                        onChange={(event) => onType(event.target.value)}
                    />
                    {showAnswers && shortAnswered && (
                        <div className={shortCorrect ? styles.verdictCorrect : styles.verdictWrong}>
                            {shortCorrect ? <CheckOutlined aria-hidden="true" /> : <CloseOutlined aria-hidden="true" />}
                            <span>{shortCorrect ? 'Khớp đáp án chấp nhận' : 'Chưa khớp đáp án chấp nhận'}</span>
                        </div>
                    )}
                    {showAnswers && question.acceptedAnswers !== null && (
                        <AcceptedAnswers answers={question.acceptedAnswers} />
                    )}
                </div>
            ) : (
                <div role={multiple ? 'group' : 'radiogroup'} aria-labelledby={headingId} className={styles.options}>
                    {question.options.map((option, optionIndex) => {
                        const checked = Array.isArray(value) ? value.includes(optionIndex) : value === optionIndex;
                        const isCorrectOption = showAnswers && isKeyOption(question, optionIndex);
                        const isWrongPick = showAnswers && checked && !isCorrectOption;
                        const optionClass = isCorrectOption && checked
                            ? styles.optionCorrectChecked
                            : isCorrectOption
                                ? styles.optionCorrect
                                : isWrongPick
                                    ? styles.optionWrong
                                    : checked
                                        ? styles.optionChecked
                                        : styles.option;

                        return (
                            <label key={optionIndex} className={optionClass}>
                                <input
                                    type={multiple ? 'checkbox' : 'radio'}
                                    className={styles.optionInput}
                                    name={`preview-${question.id}`}
                                    checked={checked}
                                    onChange={() => onPick(optionIndex)}
                                />
                                <span aria-hidden="true" className={styles.letter}>{LETTERS[optionIndex]}</span>
                                <span className={styles.optionText}>
                                    <MathText text={option} />
                                    <OptionImage
                                        url={question.optionImageUrls?.[optionIndex] ?? null}
                                        alt={`Hình của lựa chọn ${LETTERS[optionIndex]}`}
                                    />
                                </span>
                                {isCorrectOption && (
                                    <span className={styles.noteCorrect}>
                                        <CheckOutlined aria-hidden="true" />
                                        {checked ? 'Bạn chọn, đúng' : 'Đáp án đúng'}
                                    </span>
                                )}
                                {isWrongPick && (
                                    <span className={styles.noteWrong}>
                                        <CloseOutlined aria-hidden="true" />
                                        Chưa đúng
                                    </span>
                                )}
                                {!showAnswers && checked && (
                                    <CheckOutlined aria-hidden="true" className={styles.checkedIcon} />
                                )}
                            </label>
                        );
                    })}
                </div>
            )}

            {showAnswers && question.explanation !== null && (
                <ExplanationBox text={question.explanation} />
            )}
        </section>
    );
}
