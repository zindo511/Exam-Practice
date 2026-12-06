import { Skeleton, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useQuery } from '@tanstack/react-query';
import { MathText } from '../../shared/math/MathText';
import { QueryError } from '../../shared/QueryError';
import { getStatistics, type QuestionStat, type Session } from './api';
import { barHeights, bucketLabels, correctPercent } from './statistics';
import styles from './SessionStatistics.module.css';

/**
 * Phân bố điểm và tỉ lệ đúng từng câu của kỳ thi, mỗi học sinh tính bằng lần điểm cao nhất. Biểu đồ vẽ bằng CSS
 * (không dùng thư viện biểu đồ); mỗi cột có nhãn đọc được cho trình đọc màn hình.
 */
export function SessionStatistics({ session }: { session: Session }) {
    const statistics = useQuery({
        queryKey: ['session-statistics', session.id],
        queryFn: () => getStatistics(session.id),
        // Cùng nhịp với bảng điểm: lúc thi học sinh nộp liên tục, kết thúc rồi thì không đổi nữa.
        refetchInterval: session.status === 'CLOSED' ? false : 10_000,
    });

    if (statistics.isError) {
        return <QueryError error={statistics.error} onRetry={() => void statistics.refetch()} />;
    }
    const data = statistics.data;
    if (data === undefined) {
        return <Skeleton active paragraph={{ rows: 4 }} />;
    }
    if (data.gradedCount === 0) {
        return <p className={styles.note}>Chưa có bài nào được chấm; biểu đồ điểm và tỉ lệ đúng hiện khi có học sinh nộp bài.</p>;
    }

    const labels = bucketLabels(data.maxScore);
    const heights = barHeights(data.scoreBuckets);
    const columns: ColumnsType<QuestionStat> = [
        {
            title: 'Câu',
            key: 'position',
            width: 70,
            render: (_, question) => <span className={styles.position}>{question.position}</span>,
        },
        {
            title: 'Nội dung',
            key: 'content',
            render: (_, question) => <div className={styles.content}><MathText text={question.content} /></div>,
        },
        {
            title: 'Tỉ lệ đúng',
            key: 'rate',
            width: 220,
            render: (_, question) => {
                if (question.voided) {
                    return <Tag variant="filled">Đã hủy</Tag>;
                }
                const percent = correctPercent(question.correctCount, data.gradedCount) ?? 0;
                return (
                    <div className={styles.rate}>
                        <span className={styles.rateTrack} aria-hidden="true">
                            <span className={styles.rateFill} style={{ width: `${percent}%` }} />
                        </span>
                        <span className={styles.rateText}>
                            {percent}% <span className={styles.muted}>({question.correctCount}/{data.gradedCount})</span>
                        </span>
                    </div>
                );
            },
        },
        {
            title: 'Bỏ trống',
            key: 'blank',
            width: 100,
            render: (_, question) => question.blankCount,
        },
    ];

    return (
        <div className={styles.statistics}>
            <figure className={styles.chart}>
                <figcaption className={styles.caption}>
                    Phân bố điểm của {data.gradedCount} học sinh (thang {data.maxScore})
                </figcaption>
                <ol className={styles.bars}>
                    {data.scoreBuckets.map((count, i) => (
                        <li key={labels[i]} className={styles.barItem} aria-label={`Từ ${labels[i]} điểm: ${count} học sinh`}>
                            <span className={styles.barCount} aria-hidden="true">{count > 0 ? count : ''}</span>
                            <span className={styles.barTrack} aria-hidden="true">
                                <span className={styles.bar} style={{ height: `${heights[i]}%` }} />
                            </span>
                            <span className={styles.barLabel} aria-hidden="true">{labels[i]}</span>
                        </li>
                    ))}
                </ol>
            </figure>

            {data.questions.length > 0 && (
                <section aria-labelledby="question-stats-title" className={styles.questions}>
                    <h3 id="question-stats-title" className={styles.subtitle}>Tỉ lệ đúng từng câu, câu khó nhất trước</h3>
                    <Table<QuestionStat>
                        rowKey="questionId"
                        size="small"
                        columns={columns}
                        dataSource={data.questions}
                        scroll={{ x: 640 }}
                        pagination={{ pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
                    />
                </section>
            )}
        </div>
    );
}
