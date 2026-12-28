import { useState } from 'react';
import { App, Button, Flex, Skeleton } from 'antd';
import { FileSearchOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { ExplanationBox } from '../../shared/ExplanationBox';
import { ApiError } from '../../shared/http';
import { MathText } from '../../shared/math/MathText';
import { QueryError } from '../../shared/QueryError';
import { QuestionImage } from '../../shared/QuestionImage';
import { PageSkeleton } from '../../shared/Skeletons';
import { StatusView } from '../../shared/StatusView';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { QuestionOptions } from '../questions/QuestionOptions';
import { AnswerKeyDialog } from './AnswerKeyDialog';
import { ExplanationDialog } from './ExplanationDialog';
import {
    changeVoided,
    getSession,
    type Adjustment,
    type Session,
    type SessionQuestion,
} from './api';
import { formatDateTime } from './format';
import { sessionQuestionsQuery, usePrefetchSessionQuestions } from './queries';
import { SessionHeader } from './SessionHeader';
import styles from './SessionQuestions.module.css';
import sessionStyles from './Sessions.module.css';

/** Tab "Đề thi": bản đề của kỳ thi, sửa đáp án và hủy câu khi phát hiện sai sau khi đã mở (ADR-0027). */
export function SessionQuestionsPage() {
    const id = Number(useParams().sessionId);
    usePrefetchSessionQuestions(id);
    const session = useQuery({
        queryKey: ['session', id],
        queryFn: () => getSession(id),
        enabled: Number.isInteger(id),
    });

    const notFound = !Number.isInteger(id)
        || (session.error instanceof ApiError && session.error.code === 'SESSION_NOT_FOUND');
    if (notFound) {
        return (
            <StatusView
                centered={false}
                status="404"
                title="Không tìm thấy kỳ thi"
                subTitle="Kỳ thi không tồn tại hoặc thuộc giáo viên khác."
                actionLabel="Về danh sách kỳ thi"
                to="/teacher/sessions"
            />
        );
    }
    if (session.data === undefined) {
        if (session.isError) {
            return <QueryError error={session.error} onRetry={() => void session.refetch()} />;
        }
        return <PageSkeleton />;
    }
    return <SessionQuestions session={session.data} />;
}

function SessionQuestions({ session }: { session: Session }) {
    useDocumentTitle(`${session.title} – Đề thi`);
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const [editing, setEditing] = useState<SessionQuestion | null>(null);
    const [editingExplanation, setEditingExplanation] = useState<SessionQuestion | null>(null);
    const adjustable = session.status === 'OPEN' || session.status === 'CLOSED';

    const questions = useQuery({
        ...sessionQuestionsQuery(session.id),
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
            cancelText: 'Hủy',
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
                    <h2 id="session-questions-title" className={sessionStyles.panelTitle}>
                        Đề của kỳ thi
                    </h2>
                    <p className={styles.lead}>
                        Phát hiện câu sai đáp án thì sửa đáp án; câu sai đề hoặc không có đáp án đúng thì hủy câu (tính đúng
                        cho mọi bài). Các bài đã nộp được chấm lại ngay. Nội dung câu không sửa được ở đây.
                    </p>

                    {questions.isError && <QueryError error={questions.error} onRetry={() => void questions.refetch()} />}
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
                                        {question.explanation !== null && (
                                            <ExplanationBox text={question.explanation} compact />
                                        )}
                                        {(question.voided || (question.adjusted && question.adjustedAt !== null)) && (
                                            <div className={styles.metaRow}>
                                                {question.voided && (
                                                    <span className={styles.voidedTag}>Đã hủy, tính đúng cho mọi bài</span>
                                                )}
                                                {question.adjusted && question.adjustedAt !== null && (
                                                    <span className={styles.note}>
                                                        Điều chỉnh lúc {formatDateTime(question.adjustedAt)}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <div className={styles.actions}>
                                        <Button onClick={() => setEditing(question)}>Sửa đáp án</Button>
                                        <Button onClick={() => setEditingExplanation(question)}>
                                            {question.explanation === null ? 'Thêm lời giải' : 'Sửa lời giải'}
                                        </Button>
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
            {editingExplanation !== null && (
                <ExplanationDialog
                    sessionId={session.id}
                    question={editingExplanation}
                    onClose={() => setEditingExplanation(null)}
                    onDone={(updated, bankError) => {
                        setEditingExplanation(null);
                        queryClient.setQueryData<SessionQuestion[]>(['session-questions', session.id],
                            (old) => old?.map((q) => (q.id === updated.id ? updated : q)));
                        void queryClient.invalidateQueries({ queryKey: ['attempt', session.id] });
                        if (bankError !== null) {
                            message.warning(`Đã lưu lời giải cho kỳ thi nhưng chưa sửa được câu gốc: ${bankError}`);
                        } else {
                            message.success('Đã lưu lời giải');
                            void queryClient.invalidateQueries({ queryKey: ['questions'] });
                        }
                    }}
                />
            )}
        </Flex>
    );
}
