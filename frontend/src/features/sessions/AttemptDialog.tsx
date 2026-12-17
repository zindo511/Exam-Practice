import { Button, Modal, Skeleton } from 'antd';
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
            width={760}
            title={data === undefined ? 'Bài làm' : `Bài làm của ${data.fullName ?? data.username ?? 'học sinh'}${data.attemptNumber > 1 ? ` – lần ${data.attemptNumber}` : ''}`}
            footer={<Button onClick={onClose}>Đóng</Button>}
            onCancel={onClose}
        >
            <div className={surfaceStyles.modalScrollBody}>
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
                        <ol className={styles.answerList}>
                            {data.questions.map((item) => <AnswerRow key={item.questionId} item={item} inProgress={inProgress} />)}
                        </ol>
                    </div>
                )}
            </div>
        </Modal>
    );
}

function countCorrect(questions: AttemptItem[]): number {
    return questions.filter((q) => q.correct).length;
}

/**
 * Bài đang làm thì câu chưa chọn là "Chưa trả lời" (chưa tính sai); bài đã kết thúc mới là "Bỏ trống". Câu đã hủy
 * tính đúng cho mọi bài (ADR-0027). Câu đúng sai có điểm mà chưa đúng cả 4 ý là "Đúng một phần" (ADR-0034).
 */
function AnswerRow({ item, inProgress }: { item: AttemptItem; inProgress: boolean }) {
    const unanswered = hasNoChoice(item) && item.textAnswer === null && item.trueFalse === null;
    const partial = !item.voided && !item.correct && item.type === 'TRUE_FALSE' && item.earnedPoints > 0;
    const verdict = item.voided
        ? 'Câu đã hủy, tính đúng'
        : unanswered ? (inProgress ? 'Chưa trả lời' : 'Bỏ trống') : item.correct ? 'Đúng' : partial ? 'Đúng một phần' : 'Sai';
    const verdictClass = item.voided
        ? styles.verdict_voided
        : unanswered && inProgress ? styles.verdict_muted
        : item.correct ? styles.verdict_right
        : partial ? styles.verdict_partial
        : styles.verdict_wrong;
    return (
        <li className={styles.answerRow}>
            <div className={styles.answerHead}>
                <span className={styles.number}>Câu {item.position}</span>
                <span className={styles.answerVerdict}>
                    {!inProgress && (
                        <span className={styles.answerPoints}>
                            {formatScore(item.earnedPoints)}/{formatScore(item.maxPoints)} điểm
                        </span>
                    )}
                    <span className={verdictClass}>{verdict}</span>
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
