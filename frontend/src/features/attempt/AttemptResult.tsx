import type { ReactNode } from 'react';
import { Alert } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router';
import { MathText } from '../../shared/math/MathText';
import { QuestionImage } from '../../shared/QuestionImage';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { getMySession } from '../my-sessions/api';
import { backToHistory, canRetake, retakeLabel } from '../my-sessions/nextStep';
import { formatDateTime, formatScore } from '../sessions/format';
import type { Attempt, AttemptQuestion } from './api';
import styles from './Attempt.module.css';

const LETTERS = 'ABCDEF';

function choice(question: AttemptQuestion, option: number | null): ReactNode {
    return option === null ? 'Bỏ trống' : <>{LETTERS[option]}. <MathText text={question.options[option]!} /></>;
}

/** Học sinh trả lời gì: lựa chọn của câu trắc nghiệm, hoặc text đã gõ của câu trả lời ngắn. */
function picked(question: AttemptQuestion): ReactNode {
    if (question.type === 'SHORT_ANSWER') {
        return question.textAnswer === null ? 'Bỏ trống' : question.textAnswer;
    }
    return choice(question, question.selectedOption);
}

/** Đáp án đúng; câu trả lời ngắn liệt kê mọi đáp án chấp nhận được. */
function correctAnswer(question: AttemptQuestion): ReactNode {
    if (question.type === 'SHORT_ANSWER') {
        return (question.acceptedAnswers ?? []).map((answer, index) => (
            <span key={index}>{index > 0 && ' / '}<MathText text={answer} /></span>
        ));
    }
    return choice(question, question.correctOption);
}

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

/** Điểm và đáp án hiện tùy cài đặt của kỳ thi; backend đã ẩn những gì học sinh chưa được xem. */
export function AttemptResult({ attempt }: { attempt: Attempt }) {
    useDocumentTitle(`${attempt.title} – Kết quả`);
    const location = useLocation();
    // Chỉ để chọn câu thông báo khi chưa có đáp án; lỗi thì bỏ qua câu đó.
    const session = useQuery({
        queryKey: ['my-session', attempt.sessionId],
        queryFn: () => getMySession(attempt.sessionId),
    });
    const visibility = session.data?.resultVisibility;

    const wrong = attempt.questions.filter((q) => q.correct !== true);
    const noAnswersText = visibility === 'HIDDEN'
        ? 'Bài của bạn đã được nộp và chấm. Điểm sẽ hiện ở đây khi giáo viên cho xem.'
        : visibility === 'SCORE'
            ? 'Kỳ thi này không cho xem đáp án.'
            : visibility === 'SCORE_AND_ANSWERS'
                ? 'Đáp án sẽ hiện ở đây sau khi kỳ thi kết thúc.'
                : null;

    return (
        <div className={styles.resultPage}>
            {/* Bài đã kết thúc luôn nằm ở tab lịch sử; đi từ bảng lịch sử thì về đúng trang đã rời. */}
            <Link to={backToHistory(location.state)}>Lịch sử điểm</Link>

            <section className={styles.resultHero}>
                <div className={styles.resultHeading}>
                    <h1 className={styles.resultTitle}>{attempt.title}</h1>
                    <div className={styles.resultLine}>
                        {attempt.attemptNumber > 1 && `Lần ${attempt.attemptNumber}. `}{finishedLine(attempt)}
                    </div>
                    {/* Làm lại đi qua phòng chờ như lần đầu; ở đó cũng có danh sách các lần (ADR-0026). */}
                    {session.data !== undefined && canRetake(session.data) && (
                        <Link to={`/student/sessions/${attempt.sessionId}`}>{retakeLabel(session.data)}</Link>
                    )}
                </div>
                {attempt.score === null ? (
                    <div className={styles.resultHidden}>Giáo viên chưa cho xem điểm</div>
                ) : (
                    <div className={styles.scoreBox}>
                        <div className={styles.bigScore}>{formatScore(attempt.score)}</div>
                        <div className={styles.scoreNote}>
                            trên {attempt.maxScore}
                            <br />
                            Đúng {attempt.correctCount}/{attempt.totalQuestions} câu
                        </div>
                    </div>
                )}
            </section>

            {attempt.score !== null && attempt.adjustedPositions.length > 0 && (
                <Alert
                    type="info"
                    showIcon
                    title={adjustedText(attempt)}
                />
            )}

            {attempt.answersRevealed ? (
                <div className={styles.resultColumns}>
                    <section className={styles.wrongPanel} aria-labelledby="wrong-title">
                        <h2 id="wrong-title" className={styles.panelTitle}>Câu chưa đúng</h2>
                        {wrong.length === 0 ? (
                            <p className={styles.muted}>Bạn trả lời đúng tất cả các câu.</p>
                        ) : (
                            <ol className={styles.wrongList}>
                                {wrong.map((q) => (
                                    <li key={q.questionId} className={styles.wrongItem}>
                                        <div className={styles.wrongContent}>
                                            <span className={styles.wrongNumber}>Câu {q.position}. </span><MathText text={q.content} />
                                        </div>
                                        <QuestionImage url={q.imageUrl} alt={`Hình của câu ${q.position}`} />
                                        <dl className={styles.wrongFacts}>
                                            <dt>{q.type === 'SHORT_ANSWER' ? 'Bạn trả lời' : 'Bạn chọn'}</dt>
                                            <dd className={styles.picked}>{picked(q)}</dd>
                                            <dt>{q.type === 'SHORT_ANSWER' ? 'Đáp án chấp nhận' : 'Đáp án đúng'}</dt>
                                            <dd>{correctAnswer(q)}</dd>
                                        </dl>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </section>
                    <aside className={styles.palettePanel}>
                        <h2 className={styles.paletteTitle}>Tất cả {attempt.totalQuestions} câu</h2>
                        <div className={styles.palette}>
                            {attempt.questions.map((q) => (
                                <div
                                    key={q.questionId}
                                    role="img"
                                    aria-label={`Câu ${q.position}: ${q.voided ? 'đã hủy, tính đúng' : q.correct === true ? 'đúng' : 'chưa đúng'}`}
                                    className={q.correct === true ? styles.cell : styles.cellWrong}
                                >
                                    {q.position}
                                </div>
                            ))}
                        </div>
                        <div className={styles.legend}>
                            <div><span aria-hidden="true" className={styles.swatch} />Đúng</div>
                            <div><span aria-hidden="true" className={styles.swatchWrong} />Sai hoặc bỏ trống</div>
                        </div>
                    </aside>
                </div>
            ) : noAnswersText !== null && (
                <section className={styles.noteBox}>{noAnswersText}</section>
            )}
        </div>
    );
}
