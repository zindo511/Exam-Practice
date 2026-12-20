import { useState } from 'react';
import { Button, Modal, Segmented, Skeleton } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { ExplanationBox } from '../../shared/ExplanationBox';
import { MathText } from '../../shared/math/MathText';
import { QueryError } from '../../shared/QueryError';
import { QuestionImage } from '../../shared/QuestionImage';
import surfaceStyles from '../../shared/surface.module.css';
import { TrueFalseInput } from '../attempt/TrueFalseInput';
import { hasNoChoice, isChosenOption, isCorrectOption } from '../questions/optionKeys';
import { getAttempt, type AttemptItem } from './api';
import { ATTEMPT_STATUS_LABEL, formatDateTime, formatScore } from './format';
import styles from './Sessions.module.css';

const LETTERS = 'ABCDEF';

/** Kết quả một câu, quyết định màu ô trong bảng câu, vạch màu bên trái câu và nhãn. */
type Verdict = 'right' | 'partial' | 'wrong' | 'blank' | 'pending' | 'voided';

const VERDICT_LABEL: Record<Verdict, string> = {
    right: 'Đúng',
    partial: 'Đúng một phần',
    wrong: 'Sai',
    blank: 'Bỏ trống',
    pending: 'Chưa trả lời',
    voided: 'Câu đã hủy, tính đúng',
};

type Filter = 'all' | 'review';

type Props = { sessionId: number; attemptId: number; onClose: () => void };

/** Bài đang làm thì tải lại định kỳ để thấy câu học sinh vừa chọn. */
const IN_PROGRESS_POLL_MS = 5_000;

/**
 * Bài làm của một học sinh: từng câu chọn gì, đáp án đúng là gì. Giáo viên xem được cả bài đang làm; khi
 * đó chưa có điểm (server chỉ chấm lúc chốt bài) nên hiện số câu đúng tạm tính trên các câu đã trả lời.
 */
export function AttemptDialog({ sessionId, attemptId, onClose }: Props) {
    const attempt = useQuery({
        queryKey: ['attempt', sessionId, attemptId],
        queryFn: () => getAttempt(sessionId, attemptId),
        refetchInterval: (query) => (query.state.data?.status === 'IN_PROGRESS' ? IN_PROGRESS_POLL_MS : false),
    });
    const data = attempt.data;
    const inProgress = data?.status === 'IN_PROGRESS';

    return (
        <Modal
            open
            centered
            width={1040}
            title={data === undefined ? 'Bài làm' : `Bài làm của ${data.fullName ?? data.username ?? 'học sinh'}${data.attemptNumber > 1 ? ` – lần ${data.attemptNumber}` : ''}`}
            footer={<Button onClick={onClose}>Đóng</Button>}
            onCancel={onClose}
        >
            <div className={styles.attemptScrollBody}>
                {attempt.isError && <QueryError error={attempt.error} onRetry={() => void attempt.refetch()} />}
                {attempt.isPending && <Skeleton active paragraph={{ rows: 6 }} />}
                {data !== undefined && (
                    <div className={styles.attempt}>
                        <div className={styles.attemptFacts}>
                            <dl className={styles.facts}>
                                <dt>Trạng thái</dt>
                                <dd>
                                    <span className={styles[`attemptTag_${data.status}`]}>
                                        {ATTEMPT_STATUS_LABEL[data.status]}
                                    </span>
                                </dd>
                                <dt>Điểm</dt>
                                <dd>
                                    {data.score === null
                                        ? `Chưa có (bài đang làm). Tạm tính: đúng ${countCorrect(data.questions)}/${data.answeredCount} câu đã trả lời`
                                        : `${formatScore(data.score)}/${data.maxScore}, đúng hoàn toàn ${data.correctCount}/${data.totalQuestions} câu`}
                                </dd>
                                <dt>Đã trả lời</dt>
                                <dd>{data.answeredCount}/{data.totalQuestions} câu</dd>
                                <dt>Bắt đầu</dt>
                                <dd>{formatDateTime(data.startedAt)}</dd>
                                <dt>Hạn chót</dt>
                                <dd>{formatDateTime(data.deadline)}</dd>
                                {data.submittedAt !== null && (
                                    <>
                                        <dt>Kết thúc</dt>
                                        <dd>{formatDateTime(data.submittedAt)}</dd>
                                    </>
                                )}
                            </dl>
                        </div>
                        <AnswerReview questions={data.questions} inProgress={inProgress} />
                    </div>
                )}
            </div>
        </Modal>
    );
}

function countCorrect(questions: AttemptItem[]): number {
    return questions.filter((q) => q.correct).length;
}

function isUnanswered(item: AttemptItem): boolean {
    return hasNoChoice(item) && item.textAnswer === null && item.trueFalse === null;
}

/**
 * Bài đang làm thì câu chưa chọn là "Chưa trả lời" (chưa tính sai); bài đã kết thúc mới là "Bỏ trống". Câu đã hủy
 * tính đúng cho mọi bài (ADR-0027). Câu đúng sai có điểm mà chưa đúng cả 4 ý là "Đúng một phần" (ADR-0034).
 */
function verdictOf(item: AttemptItem, inProgress: boolean): Verdict {
    if (item.voided) {
        return 'voided';
    }
    if (isUnanswered(item)) {
        return inProgress ? 'pending' : 'blank';
    }
    if (item.correct) {
        return 'right';
    }
    return item.type === 'TRUE_FALSE' && item.earnedPoints > 0 ? 'partial' : 'wrong';
}

/** Câu giáo viên cần xem kỹ: sai, đúng một phần, bỏ trống. */
function needsReview(verdict: Verdict): boolean {
    return verdict === 'wrong' || verdict === 'partial' || verdict === 'blank';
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

    function jumpTo(question: AttemptItem): void {
        if (filter === 'review' && !needsReview(verdict(question))) {
            setFilter('all');
        }
        setFocused(question.questionId);
        // Chờ danh sách vẽ lại khi vừa đổi bộ lọc. Chỉ cuộn vùng nội dung của hộp thoại: scrollIntoView cuộn cả
        // trang phía sau làm hộp thoại bị đẩy lệch.
        setTimeout(() => {
            const row = document.getElementById(`attempt-q-${question.questionId}`);
            const box = row?.closest(`.${surfaceStyles.modalScrollBody}`);
            if (row && box) {
                const boxRect = box.getBoundingClientRect();
                // Màn hẹp: bảng câu dính ở đầu và che mất phần trên của câu, nên chừa thêm chiều cao của bảng.
                const palette = box.querySelector(`.${styles.paletteBox}`)?.getBoundingClientRect();
                const covered = palette !== undefined && palette.width > boxRect.width / 2 ? palette.height : 0;
                const offset = row.getBoundingClientRect().top - boxRect.top - covered;
                box.scrollBy({ top: offset - 8, behavior: 'smooth' });
            }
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
                    <ol className={styles.answerList}>
                        {shown.map((item) => (
                            <AnswerRow
                                key={item.questionId}
                                item={item}
                                verdict={verdict(item)}
                                inProgress={inProgress}
                                focused={focused === item.questionId}
                            />
                        ))}
                    </ol>
                )}
            </div>
            <aside className={styles.paletteBox} aria-label="Kết quả từng câu">
                <p className={styles.paletteTitle}>Tất cả {questions.length} câu</p>
                <div className={styles.palette}>
                    {questions.map((q) => {
                        const v = verdict(q);
                        return (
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
                <span className={styles.number}>Câu {item.position}</span>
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
                <TrueFalseInput statements={item.options} value={item.trueFalse} correctFlags={item.correctFlags} />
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
                                <span className={styles.choiceText}><MathText text={option} /></span>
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
