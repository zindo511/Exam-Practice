import { useState, type ReactNode } from 'react';
import { Alert, Segmented } from 'antd';
import {
    ArrowLeftOutlined,
    CheckOutlined,
    ClockCircleOutlined,
    CloseOutlined,
    LockOutlined,
    MinusOutlined,
    PieChartOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { ExplanationBox } from '../../shared/ExplanationBox';
import { MathText } from '../../shared/math/MathText';
import { OptionImage, QuestionImage } from '../../shared/QuestionImage';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { getMySession, listMyAttempts, type MyAttempt } from '../my-sessions/api';
import { ATTEMPT_LABEL } from '../my-sessions/labels';
import { backToHistory, canRetake, retakeLabel } from '../my-sessions/nextStep';
import { scoreLevel, scorePercent } from '../my-sessions/scoreLevel';
import { partPoints, shownParts, splitParts } from '../questions/examParts';
import { formatDateTime, formatScore } from '../sessions/format';
import { isChosenOption, isCorrectOption } from '../questions/optionKeys';
import type { Attempt, AttemptQuestion } from './api';
import styles from './AttemptResult.module.css';
import { TrueFalseInput } from './TrueFalseInput';
import { countVerdicts, needsReview, VERDICT_LABEL, verdictOf, type Verdict } from './resultView';

const LETTERS = 'ABCDEF';

type Filter = 'review' | 'all';

/** Bài kết thúc bằng cách nào; cả ba cách đều đã được chấm. */
function finishedLine(attempt: Attempt): string {
    const at = attempt.submittedAt === null ? '' : ` lúc ${formatDateTime(attempt.submittedAt)}`;
    switch (attempt.status) {
        case 'EXPIRED':
            return `Hết giờ, bài được tự nộp${at}`;
        case 'LOCKED':
            return `Bài bị giáo viên khóa${at}`;
        default:
            return `Nộp${at}`;
    }
}

/** Giáo viên sửa đáp án hoặc hủy câu sau khi ra đề nên điểm đã được chấm lại (ADR-0027). */
function adjustedText(attempt: Attempt): string {
    const adjusted = attempt.adjustedPositions.join(', ');
    const voided = attempt.questions.filter((q) => q.voided).map((q) => q.position);
    return `Giáo viên đã điều chỉnh câu ${adjusted} sau khi ra đề, điểm của bạn đã được chấm lại.`
        + (voided.length === 0 ? '' : ` Câu ${voided.join(', ')} bị hủy và được tính đúng cho mọi bài.`);
}

const VERDICT_ICON: Record<Verdict, ReactNode> = {
    correct: <CheckOutlined />,
    partial: <PieChartOutlined />,
    voided: <CheckOutlined />,
    wrong: <CloseOutlined />,
    blank: <MinusOutlined />,
};

/** Điểm và đáp án hiện tùy cài đặt của kỳ thi; backend đã ẩn những gì học sinh chưa được xem. */
export function AttemptResult({ attempt }: { attempt: Attempt }) {
    useDocumentTitle(`${attempt.title} – Kết quả`);
    const location = useLocation();
    // Chỉ để chọn câu thông báo khi chưa có đáp án và nút làm lại; lỗi thì bỏ qua.
    const session = useQuery({
        queryKey: ['my-session', attempt.sessionId],
        queryFn: () => getMySession(attempt.sessionId),
    });
    // Kỳ thi có nhiều lần làm thì tải danh sách các lần để chuyển qua lại ngay trên trang kết quả (ADR-0026).
    const hasMultiple = (session.data?.attemptCount ?? 0) > 1 || attempt.attemptNumber > 1;
    const attempts = useQuery({
        queryKey: ['my-attempts', attempt.sessionId],
        queryFn: () => listMyAttempts(attempt.sessionId),
        enabled: hasMultiple,
    });
    const visibility = session.data?.resultVisibility;
    const noAnswers = attempt.score === null || visibility === 'HIDDEN'
        ? {
            icon: <ClockCircleOutlined />,
            title: 'Điểm chưa được công bố',
            description: 'Bài của bạn đã được nộp và chấm. Điểm sẽ hiện ở đây khi giáo viên cho xem.',
        }
        : visibility === 'SCORE'
            ? {
                icon: <LockOutlined />,
                title: 'Đáp án chi tiết đang ẩn',
                description: 'Kỳ thi này không cho xem đáp án.',
            }
            : visibility === 'SCORE_AND_ANSWERS'
                ? {
                    icon: <ClockCircleOutlined />,
                    title: 'Đáp án sẽ mở sau kỳ thi',
                    description: 'Đáp án sẽ hiện ở đây sau khi kỳ thi kết thúc.',
                }
                : null;
    const backUrl = backToHistory(location.state);

    return (
        <div className={styles.page}>
            {/* Bài đã kết thúc luôn nằm ở tab lịch sử; đi từ bảng lịch sử thì về đúng trang đã rời. */}
            <Link to={backUrl} className={styles.backLink}>
                <ArrowLeftOutlined aria-hidden="true" /> Lịch sử điểm
            </Link>

            <section className={styles.hero}>
                <div className={styles.heading}>
                    <h1 className={styles.title}>{attempt.title}</h1>
                    <div className={styles.line}>
                        {attempt.attemptNumber > 1 && `Lần ${attempt.attemptNumber}. `}{finishedLine(attempt)}
                    </div>
                    {/* Làm lại đi qua phòng chờ như lần đầu; ở đó cũng có danh sách các lần (ADR-0026). */}
                    {session.data !== undefined && canRetake(session.data) && (
                        <Link className={styles.retake} to={`/student/sessions/${attempt.sessionId}`}>
                            {retakeLabel(session.data)}
                        </Link>
                    )}
                </div>
                {attempt.score !== null && <ScoreSummary attempt={attempt} />}
            </section>

            {attempts.data !== undefined && attempts.data.length > 1 && (
                <AttemptSwitcher
                    attempts={attempts.data}
                    currentId={attempt.id}
                    maxScore={attempt.maxScore}
                    bestScore={session.data?.score ?? null}
                    linkState={location.state}
                />
            )}

            {attempt.score !== null && attempt.adjustedPositions.length > 0 && (
                <Alert type="info" showIcon title={adjustedText(attempt)} />
            )}

            {attempt.answersRevealed ? <Review attempt={attempt} /> : noAnswers !== null && (
                <section className={styles.note}>
                    <EmptyState
                        icon={noAnswers.icon}
                        title={noAnswers.title}
                        description={noAnswers.description}
                        actions={(
                            <Link to={backUrl} className={styles.backAction}>
                                Về lịch sử điểm
                            </Link>
                        )}
                    />
                </section>
            )}
        </div>
    );
}

/** Điểm lớn tô màu theo mức, thanh tỉ lệ, và số câu đúng, sai, bỏ trống khi đã có đáp án. */
function ScoreSummary({ attempt }: { attempt: Attempt }) {
    if (attempt.score === null) {
        return null;
    }
    const level = scoreLevel(attempt.score, attempt.maxScore);
    const counts = attempt.answersRevealed ? countVerdicts(attempt.questions) : null;
    return (
        <div className={`${styles.score} ${styles[`level_${level}`]}`}>
            <div className={styles.scoreValue}>
                <span className={styles.bigScore}>{formatScore(attempt.score)}</span>
                <span className={styles.scoreMax}>/{attempt.maxScore}</span>
            </div>
            <div className={styles.scoreBar} aria-hidden="true">
                <span style={{ width: `${scorePercent(attempt.score, attempt.maxScore)}%` }} />
            </div>
            {counts === null ? (
                <div className={styles.counts}>Đúng {attempt.correctCount}/{attempt.totalQuestions} câu</div>
            ) : (
                <div className={styles.counts}>
                    <span className={styles.countCorrect}><CheckOutlined /> {counts.correct + counts.voided} đúng</span>
                    {counts.partial > 0 && (
                        <span className={styles.countPartial}><PieChartOutlined /> {counts.partial} đúng một phần</span>
                    )}
                    <span className={styles.countWrong}><CloseOutlined /> {counts.wrong} sai</span>
                    <span className={styles.countBlank}><MinusOutlined /> {counts.blank} bỏ trống</span>
                </div>
            )}
        </div>
    );
}

/** Xem lại từng câu: mặc định chỉ câu sai và bỏ trống; bảng câu bên phải bấm để nhảy tới câu. */
function Review({ attempt }: { attempt: Attempt }) {
    const toReview = attempt.questions.filter(needsReview);
    const [filter, setFilter] = useState<Filter>(toReview.length > 0 ? 'review' : 'all');
    const [focused, setFocused] = useState<number | null>(null);
    const shown = filter === 'review' ? toReview : attempt.questions;
    // Phần của đề suy ra từ loại câu (ADR-0034); đề một loại câu thì không chia.
    const parts = splitParts(attempt.questions);
    const multiPart = parts.length > 1;

    function jumpTo(question: AttemptQuestion): void {
        if (filter === 'review' && !needsReview(question)) {
            setFilter('all');
        }
        setFocused(question.questionId);
        // Chờ danh sách vẽ lại khi vừa đổi bộ lọc.
        setTimeout(() => {
            document.getElementById(`result-q-${question.questionId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    }

    return (
        <div className={styles.columns}>
            <section className={styles.reviewPanel} aria-labelledby="review-title">
                <div className={styles.reviewHead}>
                    <h2 id="review-title" className={styles.panelTitle}>Xem lại bài làm</h2>
                    <Segmented<Filter>
                        value={filter}
                        onChange={setFilter}
                        options={[
                            { value: 'review', label: `Câu sai, bỏ trống (${toReview.length})` },
                            { value: 'all', label: `Tất cả (${attempt.questions.length})` },
                        ]}
                    />
                </div>
                {shown.length === 0 ? (
                    <EmptyState
                        compact
                        icon={<CheckOutlined />}
                        title="Bạn trả lời đúng tất cả các câu"
                        description="Chuyển sang “Tất cả” nếu bạn muốn xem lại chi tiết từng câu."
                    />
                ) : (
                    <div className={styles.partList}>
                        {(multiPart ? shownParts(parts, shown) : [{ part: undefined, items: shown }]).map(({ part, items }) => {
                            const points = part === undefined ? null : partPoints(part.items);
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
                                    <ol className={styles.questionList}>
                                        {items.map((q) => (
                                            <QuestionReview key={q.questionId} question={q} focused={focused === q.questionId} />
                                        ))}
                                    </ol>
                                </section>
                            );
                        })}
                    </div>
                )}
            </section>

            <aside className={styles.palettePanel} aria-labelledby="palette-title">
                <h2 id="palette-title" className={styles.paletteTitle}>Tất cả {attempt.totalQuestions} câu</h2>
                <div className={styles.palette}>
                    {attempt.questions.map((q, index) => {
                        const verdict = verdictOf(q);
                        const part = multiPart ? parts.find((p) => p.first === index) : undefined;
                        const cell = (
                            <button
                                key={q.questionId}
                                type="button"
                                className={styles[`cell_${verdict}`]}
                                aria-label={`Câu ${q.position}: ${VERDICT_LABEL[verdict].toLowerCase()}. Bấm để xem.`}
                                onClick={() => jumpTo(q)}
                            >
                                {q.position}
                            </button>
                        );
                        return part === undefined ? cell : [
                            <div key={`part-${index}`} className={styles.paletteGroup} title={part.title}>{part.label}</div>,
                            cell,
                        ];
                    })}
                </div>
                <div className={styles.legend}>
                    <div><span aria-hidden="true" className={styles.swatch_correct} />Đúng</div>
                    {attempt.questions.some((q) => q.type === 'TRUE_FALSE') && (
                        <div><span aria-hidden="true" className={styles.swatch_partial} />Đúng một phần</div>
                    )}
                    <div><span aria-hidden="true" className={styles.swatch_wrong} />Sai</div>
                    <div><span aria-hidden="true" className={styles.swatch_blank} />Bỏ trống</div>
                    {attempt.questions.some((q) => q.voided) && (
                        <div><span aria-hidden="true" className={styles.swatch_voided} />Câu đã hủy, tính đúng</div>
                    )}
                </div>
            </aside>
        </div>
    );
}

/** Một câu: nội dung, hình, các lựa chọn với lựa chọn của học sinh và đáp án đúng được đánh dấu. */
function QuestionReview({ question, focused }: { question: AttemptQuestion; focused: boolean }) {
    const verdict = verdictOf(question);
    return (
        <li
            id={`result-q-${question.questionId}`}
            className={`${styles.questionCard} ${focused ? styles.questionFocused : ''}`}
        >
            <div className={styles.questionTop}>
                <span className={styles.questionNumber}>Câu {question.position}</span>
                <span className={styles.verdictGroup}>
                    {question.earnedPoints !== null && question.maxPoints !== null && (
                        <span className={styles.points}>
                            {formatScore(question.earnedPoints)}/{formatScore(question.maxPoints)} điểm
                        </span>
                    )}
                    <span className={styles[`badge_${verdict}`]}>{VERDICT_ICON[verdict]} {VERDICT_LABEL[verdict]}</span>
                </span>
            </div>
            <div className={styles.questionContent}><MathText text={question.content} /></div>
            <QuestionImage url={question.imageUrl} alt={`Hình của câu ${question.position}`} />
            {question.type === 'SHORT_ANSWER' ? (
                <ShortAnswerReview question={question} />
            ) : question.type === 'TRUE_FALSE' ? (
                <TrueFalseInput
                    statements={question.options}
                    value={question.trueFalse}
                    correctFlags={question.correctFlags}
                    imageUrls={question.optionImageUrls}
                />
            ) : (
                <ChoiceReview question={question} />
            )}
            {question.explanation !== null && <ExplanationBox text={question.explanation} />}
        </li>
    );
}

function ChoiceReview({ question }: { question: AttemptQuestion }) {
    return (
        <ul className={styles.options} aria-label={question.type === 'MULTIPLE_CHOICE' ? 'Câu nhiều đáp án, chọn đúng hết mới được điểm' : undefined}>
            {question.options.map((option, index) => {
                const correct = isCorrectOption(question, index);
                const chosen = isChosenOption(question, index);
                const className = correct ? styles.optionCorrect : chosen ? styles.optionWrong : styles.option;
                return (
                    <li key={index} className={className}>
                        <span aria-hidden="true" className={styles.letter}>{LETTERS[index]}</span>
                        <span className={styles.optionText}>
                            <MathText text={option} />
                            <OptionImage url={question.optionImageUrls?.[index] ?? null} alt={`Hình của lựa chọn ${LETTERS[index]}`} />
                        </span>
                        {(chosen || correct) && (
                            <span className={styles.optionNote}>
                                {chosen && correct ? 'Bạn chọn, đúng' : chosen ? 'Bạn chọn' : 'Đáp án đúng'}
                            </span>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

function ShortAnswerReview({ question }: { question: AttemptQuestion }) {
    const verdict = verdictOf(question);
    return (
        <dl className={styles.facts}>
            <dt>Bạn trả lời</dt>
            <dd className={verdict === 'wrong' ? styles.factWrong : verdict === 'blank' ? styles.factBlank : styles.factCorrect}>
                {question.textAnswer ?? 'Bỏ trống'}
            </dd>
            <dt>Đáp án chấp nhận</dt>
            <dd>
                {(question.acceptedAnswers ?? []).map((answer, index) => (
                    <span key={index}>{index > 0 && ' / '}<MathText text={answer} /></span>
                ))}
            </dd>
        </dl>
    );
}

/** Thanh chuyển giữa các lần làm bài của học sinh trong cùng một kỳ thi (ADR-0026). */
function AttemptSwitcher({
    attempts,
    currentId,
    maxScore,
    bestScore,
    linkState,
}: {
    attempts: MyAttempt[];
    currentId: number;
    maxScore: number;
    bestScore: number | null;
    linkState: unknown;
}) {
    const scoredCount = attempts.filter((a) => a.score !== null).length;
    const best = scoredCount > 1 && bestScore !== null
        ? attempts.find((a) => a.score === bestScore)
        : undefined;

    return (
        <nav aria-label="Các lần làm bài" className={styles.attemptSwitcher}>
            <span className={styles.attemptSwitcherLabel}>Các lần làm ({attempts.length}):</span>
            <ul className={styles.attemptTabs}>
                {attempts.map((item) => {
                    const active = item.attemptId === currentId;
                    const isBest = item === best;
                    return (
                        <li key={item.attemptId}>
                            <Link
                                to={`/student/attempts/${item.attemptId}`}
                                state={linkState}
                                replace
                                aria-current={active ? 'page' : undefined}
                                className={active ? styles.attemptTabActive : styles.attemptTab}
                            >
                                <span className={styles.attemptTabNumber}>Lần {item.attemptNumber}</span>
                                <span className={styles.attemptTabMeta}>
                                    {item.score !== null
                                        ? `${formatScore(item.score)}/${maxScore}`
                                        : ATTEMPT_LABEL[item.status]}
                                </span>
                                {isBest && <span className={styles.bestTag}>Cao nhất</span>}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
