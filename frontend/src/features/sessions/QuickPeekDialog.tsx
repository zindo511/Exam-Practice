import { Button, Modal, Skeleton } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { QueryError } from '../../shared/QueryError';
import { partPoints, splitParts } from '../questions/examParts';
import { getAttempt } from './api';
import { countVerdicts, formatDuration, scoreByTopic } from './attemptVerdict';
import { ATTEMPT_STATUS_LABEL, formatScore } from './format';
import { attemptPath } from './paths';
import styles from './Sessions.module.css';

type Props = { sessionId: number; attemptId: number; onClose: () => void };

/**
 * Xem nhanh một bài làm ngay trên danh sách kết quả: điểm, thời gian làm, số câu đúng / sai / bỏ trống và điểm theo
 * chuyên đề (ADR-0035). Không có chi tiết từng câu: muốn xem thì mở trang bài làm.
 */
export function QuickPeekDialog({ sessionId, attemptId, onClose }: Props) {
    const navigate = useNavigate();
    const attempt = useQuery({
        queryKey: ['attempt', sessionId, attemptId],
        queryFn: () => getAttempt(sessionId, attemptId),
    });
    const data = attempt.data;
    const inProgress = data?.status === 'IN_PROGRESS';
    const counts = data === undefined ? undefined : countVerdicts(data.questions, inProgress);
    const topics = data === undefined ? [] : scoreByTopic(data.questions, inProgress);
    // Điểm từng phần (ADR-0034), chỉ khi đề có nhiều phần và bài đã chấm.
    const parts = data === undefined || inProgress ? [] : splitParts(data.questions);
    const name = data === undefined ? 'học sinh' : (data.fullName ?? data.username ?? 'học sinh');

    return (
        <Modal
            open
            width={520}
            title={data === undefined ? 'Xem nhanh' : name}
            onCancel={onClose}
            footer={(
                <div className={styles.peekFooter}>
                    <Button onClick={onClose}>Đóng</Button>
                    <Button
                        type="primary"
                        href={attemptPath(sessionId, attemptId)}
                        onClick={(event) => {
                            if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
                                event.preventDefault();
                                navigate(attemptPath(sessionId, attemptId));
                            }
                        }}
                    >
                        Xem chi tiết bài làm
                    </Button>
                </div>
            )}
        >
            {attempt.isError && <QueryError error={attempt.error} onRetry={() => void attempt.refetch()} />}
            {attempt.isPending && <Skeleton active paragraph={{ rows: 5 }} />}
            {data !== undefined && counts !== undefined && (
                <div className={styles.peek}>
                    <div className={styles.peekStats}>
                        <div>
                            <span className={styles.peekLabel}>Điểm</span>
                            <span className={styles.peekValue}>
                                {data.score === null ? '—' : <><strong>{formatScore(data.score)}</strong>/{data.maxScore}</>}
                            </span>
                        </div>
                        <div>
                            <span className={styles.peekLabel}>Thời gian</span>
                            <span className={styles.peekValue}>
                                {data.submittedAt === null
                                    ? ATTEMPT_STATUS_LABEL[data.status]
                                    : formatDuration(data.startedAt, data.submittedAt)}
                            </span>
                        </div>
                    </div>
                    <div className={styles.peekCounts}>
                        <span className={styles.peekRight}>Đúng {counts.right}</span>
                        <span className={styles.peekWrong}>Sai {counts.wrong}</span>
                        <span className={styles.peekBlank}>{inProgress ? 'Chưa trả lời' : 'Bỏ trống'} {counts.blank}</span>
                    </div>
                    {parts.length > 1 && (
                        <section aria-labelledby="peek-parts">
                            <h3 id="peek-parts" className={styles.peekHeading}>Theo phần</h3>
                            <ul className={styles.peekParts}>
                                {parts.map((part) => {
                                    const points = partPoints(part.items);
                                    return (
                                        <li key={part.label}>
                                            <span><strong>{part.label}</strong> · {part.title}</span>
                                            {points !== null && (
                                                <span className={styles.peekTopicValue}>
                                                    {formatScore(points.earned)}/{formatScore(points.max)} điểm
                                                </span>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    )}
                    {topics.length > 0 && (
                        <section aria-labelledby="peek-topics">
                            <h3 id="peek-topics" className={styles.peekHeading}>Theo chuyên đề</h3>
                            <ul className={styles.peekTopics}>
                                {topics.map((topic) => {
                                    const percent = topic.maxPoints === 0 ? 0 : Math.round((topic.earnedPoints / topic.maxPoints) * 100);
                                    return (
                                        <li key={topic.topicName ?? '__none'}>
                                            <div className={styles.peekTopicHead}>
                                                <span className={topic.topicName === null ? styles.peekTopicNone : undefined}>
                                                    {topic.topicName ?? 'Chưa phân loại'}
                                                </span>
                                                <span className={styles.peekTopicValue}>
                                                    đúng {topic.rightCount}/{topic.questionCount} câu · {percent}%
                                                </span>
                                            </div>
                                            <div
                                                className={styles.peekBar}
                                                role="meter"
                                                aria-valuemin={0}
                                                aria-valuemax={100}
                                                aria-valuenow={percent}
                                                aria-label={`${topic.topicName ?? 'Chưa phân loại'}: ${percent}% điểm`}
                                            >
                                                <span
                                                    className={percent >= 80 ? styles.peekFillHigh : percent >= 50 ? styles.peekFillMid : styles.peekFillLow}
                                                    style={{ width: `${percent}%` }}
                                                />
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    )}
                </div>
            )}
        </Modal>
    );
}
