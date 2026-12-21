import { useState } from 'react';
import { Segmented } from 'antd';
import { ExplanationBox } from '../../shared/ExplanationBox';
import { MathText } from '../../shared/math/MathText';
import { OptionImage, QuestionImage } from '../../shared/QuestionImage';
import { TrueFalseInput } from '../attempt/TrueFalseInput';
import { DIFFICULTY_LABELS } from '../questions/api';
import { partPoints, shownParts, splitParts } from '../questions/examParts';
import { isChosenOption, isCorrectOption } from '../questions/optionKeys';
import type { AttemptItem, TeacherAttempt } from './api';
import { formatDuration, isUnanswered, needsReview, VERDICT_LABEL, verdictOf, type Verdict } from './attemptVerdict';
import { ATTEMPT_STATUS_LABEL, formatDateTime, formatScore } from './format';
import styles from './Sessions.module.css';

const LETTERS = 'ABCDEF';

type Filter = 'all' | 'review';

/**
 * Bài làm của một học sinh: thông tin chung, rồi từng câu chọn gì, đáp án đúng là gì. Giáo viên xem được cả bài đang
 * làm; khi đó chưa có điểm (server chỉ chấm lúc chốt bài) nên hiện số câu đúng tạm tính trên các câu đã trả lời.
 */
export function AttemptReview({ attempt }: { attempt: TeacherAttempt }) {
    const inProgress = attempt.status === 'IN_PROGRESS';
    return (
        <div className={styles.attempt}>
            <div className={styles.attemptFacts}>
                <dl className={styles.factsRow}>
                    <div>
                        <dt>Trạng thái</dt>
                        <dd>
                            <span className={styles[`attemptTag_${attempt.status}`]}>
                                {ATTEMPT_STATUS_LABEL[attempt.status]}
                            </span>
                        </dd>
                    </div>
                    <div>
                        <dt>Điểm</dt>
                        <dd>
                            {attempt.score === null
                                ? `Chưa có · tạm tính đúng ${attempt.questions.filter((q) => q.correct).length}/${attempt.answeredCount} câu đã trả lời`
                                : <><strong className={styles.factScore}>{formatScore(attempt.score)}</strong>/{attempt.maxScore}</>}
                        </dd>
                    </div>
                    {attempt.correctCount !== null && (
                        <div>
                            <dt>Đúng hoàn toàn</dt>
                            <dd>{attempt.correctCount}/{attempt.totalQuestions} câu</dd>
                        </div>
                    )}
                    <div>
                        <dt>Đã trả lời</dt>
                        <dd>{attempt.answeredCount}/{attempt.totalQuestions} câu</dd>
                    </div>
                    <div>
                        <dt>Thời gian làm</dt>
                        <dd>
                            {attempt.submittedAt === null
                                ? `Đang làm, hạn chót ${formatDateTime(attempt.deadline)}`
                                : `${formatDuration(attempt.startedAt, attempt.submittedAt)} (${formatDateTime(attempt.startedAt)} – ${formatDateTime(attempt.submittedAt)})`}
                        </dd>
                    </div>
                </dl>
            </div>
            <AnswerReview questions={attempt.questions} inProgress={inProgress} />
        </div>
    );
}

/**
 * Bảng câu tô màu theo kết quả để thấy ngay câu nào đúng, câu nào sai; bấm một ô để nhảy tới câu đó. Bảng nằm ở cột
 * bên phải và luôn hiện khi cuộn (màn hẹp thì dính ở đầu), nên xem xong một câu sai không phải kéo lên đầu để tìm câu
 * tiếp theo. Bộ lọc để chỉ xem câu sai và bỏ trống.
 */
function AnswerReview({ questions, inProgress }: { questions: AttemptItem[]; inProgress: boolean }) {
    const [filter, setFilter] = useState<Filter>('all');
    const [focused, setFocused] = useState<number | null>(null);
    const verdicts = new Map(questions.map((q) => [q.questionId, verdictOf(q, inProgress)]));
    const verdict = (q: AttemptItem): Verdict => verdicts.get(q.questionId) ?? 'wrong';
    const toReview = questions.filter((q) => needsReview(verdict(q)));
    const shown = filter === 'review' ? toReview : questions;
    const present = new Set(verdicts.values());
    // Phần của đề suy ra từ loại câu (ADR-0034); đề một loại câu thì không chia.
    const parts = splitParts(questions);
    const multiPart = parts.length > 1;

    function jumpTo(question: AttemptItem): void {
        if (filter === 'review' && !needsReview(verdict(question))) {
            setFilter('all');
        }
        setFocused(question.questionId);
        // Chờ danh sách vẽ lại khi vừa đổi bộ lọc. Chừa phần bị thanh chuyển học sinh dính ở đầu trang che, và cả bảng
        // câu khi nó dính ở đầu (màn hẹp).
        setTimeout(() => {
            const row = document.getElementById(`attempt-q-${question.questionId}`);
            if (row === null) {
                return;
            }
            const nav = document.querySelector('[data-review-nav]')?.getBoundingClientRect();
            const palette = document.querySelector(`.${styles.paletteBox}`)?.getBoundingClientRect();
            const coveredByPalette = palette !== undefined && palette.width > window.innerWidth / 2 ? palette.height : 0;
            const top = (nav?.bottom ?? 0) + coveredByPalette;
            window.scrollBy({ top: row.getBoundingClientRect().top - top - 12, behavior: 'smooth' });
        });
    }

    return (
        <div className={styles.reviewColumns}>
            <div className={styles.reviewMain}>
                <Segmented<Filter>
                    className={styles.reviewFilter}
                    value={filter}
                    onChange={setFilter}
                    options={[
                        { value: 'all', label: `Tất cả (${questions.length})` },
                        { value: 'review', label: `Câu sai, bỏ trống (${toReview.length})` },
                    ]}
                />
                {shown.length === 0 ? (
                    <p className={styles.reviewEmpty}>Không có câu sai hay bỏ trống.</p>
                ) : (
                    <div className={styles.partList}>
                        {(multiPart ? shownParts(parts, shown) : [{ part: undefined, items: shown }]).map(({ part, items }) => {
                            const points = part === undefined || inProgress ? null : partPoints(part.items);
                            return (
                                <section key={part?.label ?? 'all'} aria-label={part === undefined ? undefined : `${part.label}: ${part.title}`}>
                                    {part !== undefined && (
                                        <h3 className={styles.partHeading}>
                                            <span><strong>{part.label}</strong> · {part.title}</span>
                                            {points !== null && (
                                                <span className={styles.partScore}>
                                                    {formatScore(points.earned)}/{formatScore(points.max)} điểm
                                                </span>
                                            )}
                                        </h3>
                                    )}
                                    <ol className={styles.answerList}>
                                        {items.map((item) => (
                                            <AnswerRow
                                                key={item.questionId}
                                                item={item}
                                                verdict={verdict(item)}
                                                inProgress={inProgress}
                                                focused={focused === item.questionId}
                                            />
                                        ))}
                                    </ol>
                                </section>
                            );
                        })}
                    </div>
                )}
            </div>
            <aside className={styles.paletteBox} aria-label="Kết quả từng câu">
                <p className={styles.paletteTitle}>Tất cả {questions.length} câu</p>
                <div className={styles.palette}>
                    {questions.map((q, index) => {
                        const v = verdict(q);
                        const part = multiPart ? parts.find((p) => p.first === index) : undefined;
                        const cell = (
                            <button
                                key={q.questionId}
                                type="button"
                                className={styles[`cell_${v}`]}
                                aria-label={`Câu ${q.position}: ${VERDICT_LABEL[v].toLowerCase()}. Bấm để xem.`}
                                title={`Câu ${q.position}: ${VERDICT_LABEL[v]}`}
                                onClick={() => jumpTo(q)}
                            >
                                {q.position}
                            </button>
                        );
                        return part === undefined ? cell : [
                            <span key={`part-${index}`} className={styles.paletteGroup} title={part.title}>{part.label}</span>,
                            cell,
                        ];
                    })}
                </div>
                <div className={styles.legend}>
                    {(['right', 'partial', 'wrong', 'blank', 'pending', 'voided'] as const)
                        .filter((v) => present.has(v))
                        .map((v) => (
                            <span key={v}>
                                <span aria-hidden="true" className={styles[`swatch_${v}`]} />
                                {VERDICT_LABEL[v]} ({questions.filter((q) => verdict(q) === v).length})
                            </span>
                        ))}
                </div>
            </aside>
        </div>
    );
}

function AnswerRow({ item, verdict, inProgress, focused }: {
    item: AttemptItem;
    verdict: Verdict;
    inProgress: boolean;
    focused: boolean;
}) {
    const unanswered = isUnanswered(item);
    const verdictClass = verdict === 'pending' ? styles.verdict_muted : styles[`verdict_${verdict === 'blank' ? 'wrong' : verdict}`];
    return (
        <li
            id={`attempt-q-${item.questionId}`}
            className={`${styles[`answerRow_${verdict}`]} ${focused ? styles.answerRowFocused : ''}`}
        >
            <div className={styles.answerHead}>
                <span className={styles.answerTitle}>
                    <span className={styles.number}>Câu {item.position}</span>
                    {item.topicName !== null && <span className={styles.answerTopic}>{item.topicName}</span>}
                    {item.difficulty !== null && (
                        <span className={styles.answerTopic}>{DIFFICULTY_LABELS[item.difficulty]}</span>
                    )}
                </span>
                <span className={styles.answerVerdict}>
                    {!inProgress && (
                        <span className={styles.answerPoints}>
                            {formatScore(item.earnedPoints)}/{formatScore(item.maxPoints)} điểm
                        </span>
                    )}
                    <span className={verdictClass}>{VERDICT_LABEL[verdict]}</span>
                </span>
            </div>
            <div className={styles.answerContent}><MathText text={item.content} /></div>
            <QuestionImage url={item.imageUrl} alt={`Hình của câu ${item.position}`} thumbnail />
            {item.type === 'TRUE_FALSE' ? (
                <TrueFalseInput
                    statements={item.options}
                    value={item.trueFalse}
                    correctFlags={item.correctFlags}
                    imageUrls={item.optionImageUrls}
                />
            ) : item.type === 'SHORT_ANSWER' ? (
                <ul className={styles.choices}>
                    <li className={unanswered ? styles.choice : item.correct ? styles.choiceCorrect : styles.choiceWrong}>
                        <span className={styles.choiceText}>
                            Học sinh trả lời: {unanswered ? <i>bỏ trống</i> : item.textAnswer}
                        </span>
                    </li>
                    <li className={styles.choice}>
                        <span className={styles.choiceText}>
                            Đáp án chấp nhận:{' '}
                            {(item.acceptedAnswers ?? []).map((answer, index) => (
                                <span key={index}>{index > 0 && ' / '}<MathText text={answer} /></span>
                            ))}
                        </span>
                    </li>
                </ul>
            ) : (
                <ul className={styles.choices}>
                    {item.options.map((option, index) => {
                        const chosen = isChosenOption(item, index);
                        const correct = isCorrectOption(item, index);
                        const note = chosen && correct
                            ? 'Học sinh chọn · Đáp án đúng'
                            : chosen
                                ? 'Học sinh chọn'
                                : correct
                                    ? 'Đáp án đúng'
                                    : null;
                        return (
                            <li key={index} className={correct ? styles.choiceCorrect : chosen ? styles.choiceWrong : styles.choice}>
                                <span aria-hidden="true" className={styles.choiceLetter}>{LETTERS[index]}</span>
                                <span className={styles.choiceText}>
                                    <MathText text={option} />
                                    <OptionImage url={item.optionImageUrls?.[index] ?? null} alt={`Hình của lựa chọn ${LETTERS[index]}`} />
                                </span>
                                {note !== null && <span className={styles.choiceNote}>{note}</span>}
                            </li>
                        );
                    })}
                </ul>
            )}
            {item.explanation !== null && <ExplanationBox text={item.explanation} compact />}
        </li>
    );
}
