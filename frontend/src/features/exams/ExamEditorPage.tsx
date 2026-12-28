import { useEffect, useRef, useState } from 'react';
import { Alert, App, Breadcrumb, Button, Flex, Input, InputNumber, Typography } from 'antd';
import {
    ArrowDownOutlined, ArrowUpOutlined, EditOutlined, EyeOutlined, FileAddOutlined, HolderOutlined, RightOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useBlocker, useParams } from 'react-router';
import { EmptyState } from '../../shared/EmptyState';
import { ApiError } from '../../shared/http';
import { lazyDialog } from '../../shared/lazyDialog';
import { MathText } from '../../shared/math/MathText';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { QuestionImage } from '../../shared/QuestionImage';
import { PageSkeleton } from '../../shared/Skeletons';
import { StatusView } from '../../shared/StatusView';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { getQuestion, QUESTION_TYPE_LABELS, type Question } from '../questions/api';
import { formatScore } from '../sessions/format';
import { QuestionOptions } from '../questions/QuestionOptions';
import { SUBJECTS_KEY } from '../questions/subjects';
import { getExam, replaceExamQuestions, updateExam, type ExamDetail } from './api';
import { FOLDERS_KEY, listFolders, pathOf } from './folders';
import styles from './ExamEditorPage.module.css';
import {
    addQuestion,
    entriesOf,
    MAX_QUESTIONS,
    MAX_WEIGHT,
    MIN_WEIGHT,
    moveQuestion,
    moveTo,
    pointsOf,
    PREVIEW_SCALE,
    removeQuestion,
    replaceQuestion,
    sameEntries,
    setTypeWeight,
    setWeight,
    totalWeight,
    typeWeights,
    type DraftQuestion,
    type ExamEntry,
} from './examQuestions';
import { QuestionBankPanel } from './QuestionBankPanel';

const QuestionFormDialog = lazyDialog(
    () => import('../questions/QuestionFormDialog').then((m) => m.QuestionFormDialog),
);
const ExamPreviewDialog = lazyDialog(() => import('./ExamPreviewDialog').then((m) => m.ExamPreviewDialog));

export function ExamEditorPage() {
    const id = Number(useParams().examId);
    const exam = useQuery({
        queryKey: ['exam', id],
        queryFn: () => getExam(id),
        enabled: Number.isInteger(id),
        // Đang soạn mà tải lại thì không dùng được dữ liệu mới, nên không tự tải lại.
        staleTime: Infinity,
        // Rời màn là bỏ bản đã tải: mở lại đề luôn lấy bản mới, để câu vừa sửa ở ngân hàng câu hỏi
        // (nội dung, hình) hiện đúng. Giữ lại thì màn soạn đề dùng bản cũ tới khi tải lại cả trang.
        gcTime: 0,
    });

    const notFound = !Number.isInteger(id) || (exam.error instanceof ApiError && exam.error.code === 'EXAM_NOT_FOUND');
    if (notFound) {
        return (
            <StatusView
                centered={false}
                status="404"
                title="Không tìm thấy đề"
                subTitle="Đề không tồn tại, đã bị xóa, hoặc thuộc giáo viên khác."
                actionLabel="Về danh sách đề"
                to="/teacher/exams"
            />
        );
    }
    if (exam.isError) {
        return <QueryError error={exam.error} onRetry={() => void exam.refetch()} />;
    }
    if (exam.data === undefined) {
        return <PageSkeleton />;
    }
    return <ExamEditor key={id} exam={exam.data} />;
}

type Saved = { title: string; durationMinutes: number; entries: ExamEntry[] };

/** Thay đổi chỉ nằm trên giao diện cho tới khi bấm "Lưu đề". */
function ExamEditor({ exam }: { exam: ExamDetail }) {
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const [title, setTitle] = useState(exam.title);
    const folders = useQuery({ queryKey: FOLDERS_KEY, queryFn: listFolders });
    useDocumentTitle(`${title.trim() === '' ? exam.title : title.trim()} – Soạn đề`);
    const [duration, setDuration] = useState<number | null>(exam.durationMinutes);
    const [questions, setQuestions] = useState<DraftQuestion[]>(
        exam.questions.map(({ questionId, position: _, ...rest }) => ({ id: questionId, ...rest })),
    );
    const [saved, setSaved] = useState<Saved>({
        title: exam.title,
        durationMinutes: exam.durationMinutes,
        entries: exam.questions.map((q) => ({ questionId: q.questionId, weight: q.weight })),
    });
    /** Kéo thả: câu đang kéo và chỗ đang rê tới, để vẽ vạch chỗ sẽ thả. */
    const [dragFrom, setDragFrom] = useState<number | null>(null);
    const [dragOver, setDragOver] = useState<number | null>(null);

    const [previewing, setPreviewing] = useState(false);

    // Soạn đề có thể mở cả buổi; tải sẵn hộp thoại để giữa chừng mất mạng hay có bản mới vẫn mở được.
    useEffect(() => {
        ExamPreviewDialog.preload();
        QuestionFormDialog.preload();
    }, []);

    /**
     * Sửa câu (nội dung, hình) ngay trên màn soạn đề. Tải lại câu trước khi mở để có key ảnh và bản mới nhất.
     * Sửa là sửa câu trong ngân hàng, nên lưu xong là xong, không tính vào thay đổi chưa lưu của đề.
     */
    const [editing, setEditing] = useState<Question | null>(null);
    const openEdit = useMutation({
        mutationFn: getQuestion,
        onSuccess: setEditing,
        onError: (error, id) => {
            if (error instanceof ApiError && error.code === 'QUESTION_NOT_FOUND') {
                setUnavailable((old) => new Set(old).add(id));
            }
            message.error(error.message);
        },
    });

    function onEdited(question: Question): void {
        setEditing(null);
        setQuestions((qs) => replaceQuestion(qs, question));
        void queryClient.invalidateQueries({ queryKey: ['questions'] });
        void queryClient.invalidateQueries({ queryKey: SUBJECTS_KEY });
        message.success('Đã lưu câu hỏi');
    }

    function endDrag(): void {
        setDragFrom(null);
        setDragOver(null);
    }

    /** Câu bị xóa khỏi ngân hàng sau khi được thêm vào đề, để đánh dấu đỏ. */
    const [unavailable, setUnavailable] = useState<Set<number>>(new Set());

    const questionIds = questions.map((q) => q.id);
    const entries = entriesOf(questions);
    const weightSum = totalWeight(questions);
    const metaChanged = title.trim() !== saved.title || duration !== saved.durationMinutes;
    const questionsChanged = !sameEntries(entries, saved.entries);
    const dirty = metaChanged || questionsChanged;

    const titleError = title.trim() === '' ? 'Nhập tên đề' : title.trim().length > 200 ? 'Tối đa 200 ký tự' : null;
    const durationError = duration === null ? 'Nhập thời lượng' : null;

    /**
     * Hai API riêng nên lưu từng phần; phần nào xong thì ghi nhận phần đó, bấm Lưu lại là gửi phần còn thiếu.
     * Query của đề không tự tải lại (staleTime: Infinity), nên mỗi phần lưu xong phải ghi vào cache,
     * nếu không rời trang rồi quay lại sẽ thấy bản cũ.
     */
    const save = useMutation({
        mutationFn: async () => {
            const meta = { title: title.trim(), durationMinutes: duration! };
            if (metaChanged) {
                const updated = await updateExam(exam.id, meta);
                setSaved((s) => ({ ...s, ...meta }));
                queryClient.setQueryData<ExamDetail>(['exam', exam.id], (old) => ({ ...(old ?? exam), ...updated }));
            }
            if (questionsChanged) {
                const detail = await replaceExamQuestions(exam.id, entries);
                setSaved((s) => ({ ...s, entries }));
                queryClient.setQueryData<ExamDetail>(['exam', exam.id], detail);
            }
        },
        onSuccess: () => {
            message.success('Đã lưu đề');
            setUnavailable(new Set());
            void queryClient.invalidateQueries({ queryKey: ['exams'] });
        },
        onError: (error) => {
            if (error instanceof ApiError && error.code === 'QUESTION_NOT_AVAILABLE') {
                void findUnavailable().then(setUnavailable);
                void queryClient.invalidateQueries({ queryKey: ['questions'] });
            }
        },
    });

    /**
     * Câu đã lưu trong đề thì backend không cho xóa (QUESTION_IN_USE), nên chỉ cần hỏi lại các câu vừa thêm.
     * Không đọc ID trong thông báo lỗi, vì thông báo chỉ để hiển thị.
     */
    async function findUnavailable(): Promise<Set<number>> {
        const added = questions.filter((q) => !saved.entries.some((entry) => entry.questionId === q.id));
        const gone = await Promise.all(added.map((q) => getQuestion(q.id).then(
            () => null,
            (e: unknown) => (e instanceof ApiError && e.code === 'QUESTION_NOT_FOUND' ? q.id : null),
        )));
        return new Set(gone.filter((id): id is number => id !== null));
    }

    // Rời sang trang khác khi chưa lưu thì hỏi lại.
    // Đối tượng blocker đổi sau mỗi lần vẽ lại, nên chỉ chạy lại khi trạng thái đổi; nếu không sẽ mở chồng nhiều hộp thoại.
    const blocker = useBlocker(({ currentLocation, nextLocation }) =>
        dirty && currentLocation.pathname !== nextLocation.pathname);
    const blockerRef = useRef(blocker);
    blockerRef.current = blocker;
    useEffect(() => {
        if (blocker.state !== 'blocked') {
            return;
        }
        modal.confirm({
            title: 'Rời trang khi chưa lưu?',
            content: 'Các thay đổi của đề sẽ mất.',
            okText: 'Rời trang',
            okButtonProps: { danger: true },
            cancelText: 'Ở lại',
            onOk: () => blockerRef.current.proceed?.(),
            onCancel: () => blockerRef.current.reset?.(),
        });
    }, [blocker.state, modal]);

    // Đóng tab hoặc tải lại trang khi chưa lưu thì trình duyệt tự hỏi.
    useEffect(() => {
        if (!dirty) {
            return;
        }
        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    const full = questions.length >= MAX_QUESTIONS;

    const displayTitle = title.trim() === '' ? exam.title : title.trim();

    return (
        <Flex vertical gap={20}>
            <PageHeader
                breadcrumb={(
                    <Breadcrumb
                        items={[
                            { title: <Link to="/teacher/exams">Đề thi</Link> },
                            ...pathOf(folders.data ?? [], exam.folderId).map((folder) => ({
                                title: <Link to={`/teacher/exams?folder=${folder.id}`}>{folder.name}</Link>,
                            })),
                            { title: exam.title },
                        ]}
                    />
                )}
                title={displayTitle}
            />

            <div className={styles.metaCard}>
                <Flex wrap align="flex-start" gap={16}>
                    <div className={`${styles.field} ${styles.titleField}`}>
                        <label htmlFor="exam-title" className={styles.label}>Tên đề</label>
                        <Input
                            id="exam-title"
                            size="large"
                            maxLength={200}
                            value={title}
                            status={titleError === null ? undefined : 'error'}
                            aria-invalid={titleError !== null || undefined}
                            aria-describedby={titleError !== null ? 'exam-title-error' : undefined}
                            onChange={(e) => setTitle(e.target.value)}
                        />
                        {titleError !== null && (
                            <div id="exam-title-error" role="alert" className={styles.fieldError}>{titleError}</div>
                        )}
                    </div>
                    <div className={styles.field}>
                        <label htmlFor="exam-duration" className={styles.label}>Thời lượng (phút)</label>
                        <InputNumber
                            id="exam-duration"
                            size="large"
                            min={1}
                            max={300}
                            precision={0}
                            value={duration}
                            status={durationError === null ? undefined : 'error'}
                            aria-invalid={durationError !== null || undefined}
                            aria-describedby={durationError !== null ? 'exam-duration-error' : undefined}
                            onChange={setDuration}
                        />
                        {durationError !== null && (
                            <div id="exam-duration-error" role="alert" className={styles.fieldError}>{durationError}</div>
                        )}
                    </div>
                </Flex>
            </div>

            {previewing && (
                <ExamPreviewDialog
                    title={displayTitle}
                    durationMinutes={duration}
                    questions={questions}
                    onClose={() => setPreviewing(false)}
                />
            )}

            <div className={styles.columns}>
                <section className={styles.panel} aria-labelledby="exam-questions-title">
                    <Flex wrap justify="space-between" align="baseline" gap={8}>
                        <h2 id="exam-questions-title" className={styles.panelTitle}>
                            Câu trong đề
                        </h2>
                        <Typography.Text type="secondary">
                            {questions.length} câu, tối đa {MAX_QUESTIONS}
                            {questions.length > 1 && (
                                <span className={styles.dragHint}> · kéo biểu tượng ⠿ để đổi thứ tự</span>
                            )}
                        </Typography.Text>
                    </Flex>
                    {questions.length > 0 && (
                        <details className={styles.weightBar}>
                            <summary className={styles.weightBarHead}>
                                <RightOutlined aria-hidden="true" className={styles.weightBarArrow} />
                                <span className={styles.weightBarTitle}>Trọng số theo loại câu</span>
                                <span className={styles.weightBarHint}>
                                    {questions.every((q) => q.weight === questions[0]!.weight)
                                        ? `Các câu bằng nhau, ${formatScore(pointsOf(questions[0]!.weight, weightSum))} điểm/câu`
                                        : 'Điểm các câu khác nhau'}
                                </span>
                            </summary>
                            <p className={styles.weightBarHint}>
                                Tổng trọng số {weightSum}; điểm quy đổi theo thang {PREVIEW_SCALE}, thang thật chọn khi tạo kỳ thi
                            </p>
                            {typeWeights(questions).map((item) => (
                                <label key={item.type} className={styles.weightType}>
                                    <span className={styles.weightTypeName}>
                                        <span>
                                            {QUESTION_TYPE_LABELS[item.type]} <span className={styles.weightCount}>({item.count} câu)</span>
                                        </span>
                                        <span className={styles.weightPoints}>
                                            {item.weight === null
                                                ? 'Mỗi câu một trọng số'
                                                : `${formatScore(pointsOf(item.weight, weightSum))} điểm/câu`}
                                        </span>
                                    </span>
                                    <InputNumber
                                        size="small"
                                        min={MIN_WEIGHT}
                                        max={MAX_WEIGHT}
                                        precision={0}
                                        value={item.weight}
                                        placeholder="Khác nhau"
                                        controls={false}
                                        className={styles.weightInput}
                                        aria-label={`Trọng số mọi câu ${QUESTION_TYPE_LABELS[item.type].toLowerCase()}`}
                                        onChange={(value) => {
                                            if (value !== null) {
                                                setQuestions((qs) => setTypeWeight(qs, item.type, value));
                                            }
                                        }}
                                    />
                                </label>
                            ))}
                        </details>
                    )}
                    {questions.length === 0 ? (
                        <EmptyState
                            icon={<FileAddOutlined />}
                            title="Đề chưa có câu nào"
                            description={'Chọn câu ở phần "Thêm từ ngân hàng", soạn câu mới, hoặc dán nhiều câu cùng lúc.'}
                        />
                    ) : (
                        <ol className={styles.rows}>
                            {questions.map((question, index) => (
                                <li
                                    key={question.id}
                                    className={[
                                        styles.examRow,
                                        dragFrom === index ? styles.dragging : '',
                                        dragOver === index && dragFrom !== null && dragFrom !== index
                                            ? (dragFrom < index ? styles.dropBelow : styles.dropAbove)
                                            : '',
                                    ].join(' ')}
                                    draggable
                                    onDragStart={(event) => {
                                        setDragFrom(index);
                                        event.dataTransfer.effectAllowed = 'move';
                                        // Firefox chỉ cho kéo khi có dữ liệu.
                                        event.dataTransfer.setData('text/plain', String(question.id));
                                    }}
                                    onDragOver={(event) => {
                                        if (dragFrom === null) {
                                            return;
                                        }
                                        event.preventDefault();
                                        setDragOver(index);
                                    }}
                                    onDrop={(event) => {
                                        event.preventDefault();
                                        if (dragFrom !== null) {
                                            setQuestions((qs) => moveTo(qs, dragFrom, index));
                                        }
                                        endDrag();
                                    }}
                                    onDragEnd={endDrag}
                                >
                                    <span className={styles.dragHandle} aria-hidden="true" title="Kéo để đổi thứ tự">
                                        <HolderOutlined />
                                    </span>
                                    <span className={styles.number}>{index + 1}</span>
                                    <div className={styles.examBody}>
                                        <div className={styles.examContent}><MathText text={question.content} /></div>
                                        <QuestionImage url={question.imageUrl} thumbnail />
                                        <QuestionOptions question={question} />
                                        <div className={styles.examFooter}>
                                            <div className={styles.weightRow}>
                                                <label htmlFor={`weight-${question.id}`}>Trọng số</label>
                                                <InputNumber
                                                    id={`weight-${question.id}`}
                                                    size="small"
                                                    min={MIN_WEIGHT}
                                                    max={MAX_WEIGHT}
                                                    precision={0}
                                                    value={question.weight}
                                                    controls={false}
                                                    className={styles.weightInput}
                                                    aria-label={`Trọng số câu ${index + 1}`}
                                                    onChange={(value) => {
                                                        if (value !== null) {
                                                            setQuestions((qs) => setWeight(qs, question.id, value));
                                                        }
                                                    }}
                                                />
                                                <span className={styles.weightPoints}>
                                                    = {formatScore(pointsOf(question.weight, weightSum))} điểm
                                                </span>
                                            </div>
                                            <div className={styles.rowActions}>
                                                <Button
                                                    size="small"
                                                    icon={<EditOutlined />}
                                                    loading={openEdit.isPending && openEdit.variables === question.id}
                                                    disabled={openEdit.isPending}
                                                    aria-label={`Sửa câu ${index + 1}, thêm hoặc đổi hình`}
                                                    title="Sửa câu, thêm hoặc đổi hình"
                                                    onClick={() => openEdit.mutate(question.id)}
                                                />
                                                <Button
                                                    size="small"
                                                    icon={<ArrowUpOutlined />}
                                                    disabled={index === 0}
                                                    aria-label={`Đưa câu ${index + 1} lên`}
                                                    title="Đưa lên"
                                                    onClick={() => setQuestions((qs) => moveQuestion(qs, index, -1))}
                                                />
                                                <Button
                                                    size="small"
                                                    icon={<ArrowDownOutlined />}
                                                    disabled={index === questions.length - 1}
                                                    aria-label={`Đưa câu ${index + 1} xuống`}
                                                    title="Đưa xuống"
                                                    onClick={() => setQuestions((qs) => moveQuestion(qs, index, 1))}
                                                />
                                                <Button
                                                    size="small"
                                                    type="text"
                                                    danger
                                                    aria-label={`Bỏ câu ${index + 1} khỏi đề`}
                                                    onClick={() => setQuestions((qs) => removeQuestion(qs, question.id))}
                                                >
                                                    Bỏ
                                                </Button>
                                            </div>
                                        </div>
                                        {unavailable.has(question.id) && (
                                            <div role="alert" className={styles.fieldError}>Câu này đã bị xóa khỏi ngân hàng, hãy bỏ khỏi đề.</div>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ol>
                    )}
                </section>

                {editing !== null && (
                    <QuestionFormDialog question={editing} onClose={() => setEditing(null)} onSaved={onEdited} />
                )}

                <QuestionBankPanel
                    examId={exam.id}
                    addedIds={new Set(questionIds)}
                    full={full}
                    remaining={MAX_QUESTIONS - questions.length}
                    onAdd={(q) => setQuestions((qs) => addQuestion(qs, q))}
                    onAddMany={(added) => setQuestions((qs) => added.reduce(addQuestion, qs))}
                />
            </div>

            {/* Dính đáy màn hình: đề dài vẫn bấm lưu được và thấy lỗi lưu mà không phải cuộn lên đầu trang. */}
            <div className={styles.saveBar}>
                {save.error !== null && dirty && (
                    <Alert
                        role="alert"
                        type="error"
                        showIcon
                        title={unavailable.size > 0
                            ? 'Có câu vừa bị xóa khỏi ngân hàng (đánh dấu đỏ trong đề). Bỏ các câu đó rồi lưu lại.'
                            : save.error.message}
                    />
                )}
                <div className={styles.saveRow}>
                    <div role="status" className={dirty ? styles.unsaved : styles.savedNote}>
                        {titleError ?? durationError ?? (dirty ? 'Có thay đổi chưa lưu.' : 'Đã lưu.')}
                        {!dirty && <span className={styles.savedMore}> Kỳ thi đã mở không bị ảnh hưởng khi sửa đề.</span>}
                    </div>
                    <div className={styles.saveActions}>
                        <Button
                            icon={<EyeOutlined />}
                            disabled={questions.length === 0}
                            onClick={() => setPreviewing(true)}
                        >
                            Xem trước
                        </Button>
                        <Button
                            type="primary"
                            disabled={!dirty || titleError !== null || durationError !== null}
                            loading={save.isPending}
                            onClick={() => save.mutate()}
                        >
                            Lưu đề
                        </Button>
                    </div>
                </div>
            </div>
        </Flex>
    );
}
