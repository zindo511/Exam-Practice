import { useState } from 'react';
import { Alert, App, Button, Flex, Result, Skeleton, Tag, Typography } from 'antd';
import { FileSearchOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { ApiError } from '../../shared/http';
import { MathText } from '../../shared/math/MathText';
import { QuestionImage } from '../../shared/QuestionImage';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { QuestionOptions } from '../questions/QuestionOptions';
import { AnswerKeyDialog } from './AnswerKeyDialog';
import {
    changeVoided,
    getSession,
    listSessionQuestions,
    type Adjustment,
    type Session,
    type SessionQuestion,
} from './api';
import { formatDateTime } from './format';
import { SessionHeader } from './SessionHeader';
import styles from './SessionQuestions.module.css';
import sessionStyles from './Sessions.module.css';

/** Tab "Đề thi": bản đề của kỳ thi, sửa đáp án và hủy câu khi phát hiện sai sau khi đã mở (ADR-0027). */
export function SessionQuestionsPage() {
    const id = Number(useParams().sessionId);
    const session = useQuery({
        queryKey: ['session', id],
        queryFn: () => getSession(id),
        enabled: Number.isInteger(id),
    });

    const notFound = !Number.isInteger(id)
        || (session.error instanceof ApiError && session.error.code === 'SESSION_NOT_FOUND');
    if (notFound) {
        return (
            <Result
                status="404"
                title="Không tìm thấy kỳ thi"
                subTitle="Kỳ thi không tồn tại hoặc thuộc giáo viên khác."
                extra={<Link to="/teacher/sessions">Về danh sách kỳ thi</Link>}
            />
        );
    }
    if (session.data === undefined) {
        if (session.isError) {
            return (
                <Alert
                    type="error"
                    showIcon
                    title={session.error.message}
                    action={<Button onClick={() => void session.refetch()}>Thử lại</Button>}
                />
            );
        }
        return <Skeleton active paragraph={{ rows: 8 }} />;
    }
    return <SessionQuestions session={session.data} />;
}

function SessionQuestions({ session }: { session: Session }) {
    useDocumentTitle(`${session.title} – Đề thi`);
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const [editing, setEditing] = useState<SessionQuestion | null>(null);
    const adjustable = session.status === 'OPEN' || session.status === 'CLOSED';

    const questions = useQuery({
        queryKey: ['session-questions', session.id],
        queryFn: () => listSessionQuestions(session.id),
        enabled: adjustable,
    });

    /** Câu vừa đổi thay vào danh sách; bảng điểm và bài làm tải lại vì điểm đã đổi. */
    function applied({ question, regradedCount }: Adjustment): void {
        queryClient.setQueryData<SessionQuestion[]>(['session-questions', session.id],
            (old) => old?.map((q) => (q.id === question.id ? question : q)));
        void queryClient.invalidateQueries({ queryKey: ['session-results', session.id] });
        void queryClient.invalidateQueries({ queryKey: ['attempt', session.id] });
        void queryClient.invalidateQueries({ queryKey: ['session-student-attempts', session.id] });
        message.success(regradedCount === 0
            ? 'Đã lưu. Chưa có bài nào nộp, các bài sẽ được chấm theo thay đổi này.'
            : `Đã lưu và chấm lại ${regradedCount} bài.`);
    }

    const voiding = useMutation({
        mutationFn: ({ question, voided }: { question: SessionQuestion; voided: boolean }) =>
            changeVoided(session.id, question.id, voided),
        onSuccess: applied,
        onError: (error) => message.error(error.message),
    });

    function confirmVoid(question: SessionQuestion): void {
        const voided = !question.voided;
        modal.confirm({
            title: voided ? `Hủy câu ${question.position}?` : `Bỏ hủy câu ${question.position}?`,
            content: voided
                ? 'Câu này sẽ được tính đúng cho mọi bài, kể cả bài bỏ trống. Các bài đã nộp được chấm lại ngay.'
                : 'Câu này sẽ lại được chấm theo đáp án hiện tại. Các bài đã nộp được chấm lại ngay.',
            okText: voided ? 'Hủy câu' : 'Bỏ hủy',
            okButtonProps: { danger: voided },
            cancelText: 'Không',
            onOk: () => voiding.mutateAsync({ question, voided }).catch(() => undefined),
        });
    }

    return (
        <Flex vertical gap={24}>
            <SessionHeader
                sessionId={session.id}
                title={session.title}
                status={session.status}
                current="questions"
                proctored={session.proctored}
            />

            {!adjustable ? (
                <EmptyState
                    icon={<FileSearchOutlined />}
                    title="Kỳ thi chưa mở"
                    description="Đề được chụp lại lúc kỳ thi mở. Trước đó, muốn sửa câu thì sửa thẳng ở ngân hàng câu hỏi hoặc ở đề."
                />
            ) : (
                <section className={sessionStyles.panel} aria-labelledby="session-questions-title">
                    <Typography.Title level={2} id="session-questions-title" className={sessionStyles.panelTitle}>
                        Đề của kỳ thi
                    </Typography.Title>
                    <Typography.Text type="secondary">
                        Phát hiện câu sai đáp án thì sửa đáp án; câu sai đề hoặc không có đáp án đúng thì hủy câu (tính đúng
                        cho mọi bài). Các bài đã nộp được chấm lại ngay. Nội dung câu không sửa được ở đây.
                    </Typography.Text>

                    {questions.isError && (
                        <Alert
                            type="error"
                            showIcon
                            title={questions.error.message}
                            action={<Button onClick={() => void questions.refetch()}>Thử lại</Button>}
                        />
                    )}
                    {questions.isPending && <Skeleton active />}
                    {questions.data !== undefined && (
                        <ol className={styles.rows}>
                            {questions.data.map((question) => (
                                <li key={question.id} className={`${styles.row} ${question.voided ? styles.voided : ''}`}>
                                    <span className={styles.number}>{question.position}</span>
                                    <div className={styles.body}>
                                        <div className={styles.content}><MathText text={question.content} /></div>
                                        <QuestionImage url={question.imageUrl} alt={`Hình của câu ${question.position}`} thumbnail />
                                        <QuestionOptions question={question} />
                                        <div>
                                            {question.voided && <Tag color="red">Đã hủy, tính đúng cho mọi bài</Tag>}
                                            {question.adjusted && question.adjustedAt !== null && (
                                                <span className={styles.note}>
                                                    Điều chỉnh lúc {formatDateTime(question.adjustedAt)}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div className={styles.actions}>
                                        <Button onClick={() => setEditing(question)}>Sửa đáp án</Button>
                                        <Button
                                            danger={!question.voided}
                                            loading={voiding.isPending && voiding.variables.question.id === question.id}
                                            onClick={() => confirmVoid(question)}
                                        >
                                            {question.voided ? 'Bỏ hủy' : 'Hủy câu'}
                                        </Button>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    )}
                </section>
            )}

            {editing !== null && (
                <AnswerKeyDialog
                    sessionId={session.id}
                    question={editing}
                    onClose={() => setEditing(null)}
                    onDone={(adjustment, bankError) => {
                        setEditing(null);
                        applied(adjustment);
                        if (bankError !== null) {
                            message.warning(`Kỳ thi đã sửa xong nhưng chưa sửa được câu gốc: ${bankError}`);
                        } else {
                            void queryClient.invalidateQueries({ queryKey: ['questions'] });
                        }
                    }}
                />
            )}
        </Flex>
    );
}
