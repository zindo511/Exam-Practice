import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { App, Breadcrumb, Button, Checkbox, Drawer, Dropdown, Flex, Input, Pagination, Select, Tooltip, Typography } from 'antd';
import {
    BookOutlined, DeleteOutlined, DownOutlined, EditOutlined, FilterOutlined, MoreOutlined, PlusOutlined, SearchOutlined, TagsOutlined,
    UploadOutlined,
} from '@ant-design/icons';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EmptyState } from '../../shared/EmptyState';
import { ExplanationBox } from '../../shared/ExplanationBox';
import { ApiError } from '../../shared/http';
import { lazyDialog } from '../../shared/lazyDialog';
import { MathText } from '../../shared/math/MathText';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { QuestionImage } from '../../shared/QuestionImage';
import { CardListSkeleton } from '../../shared/Skeletons';
import { useCreateFromUrl } from '../../shared/useCreateFromUrl';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { GettingStarted } from '../onboarding/GettingStarted';
import {
    createSubject, createTopic, deleteQuestion, deleteSubject, deleteTopic, DIFFICULTIES, DIFFICULTY_LABELS, listQuestions,
    PAGE_SIZE, QUESTION_TYPE_LABELS, renameSubject, renameTopic, type Difficulty, type Question, type QuestionFilter,
    type QuestionType, type Subject, type Topic,
} from './api';
import { ClassifyDialog } from './ClassifyDialog';
import { NameDialog } from './NameDialog';
import { SubjectNav, type BankScope } from './SubjectNav';
import { SUBJECTS_KEY, topicPath, useSubjects } from './subjects';
import sideNav from '../../shared/sideNav.module.css';
import { QuestionOptions } from './QuestionOptions';
import styles from './QuestionListPage.module.css';

const BulkImportDialog = lazyDialog(() => import('./BulkImportDialog').then((m) => m.BulkImportDialog));
const QuestionFormDialog = lazyDialog(() => import('./QuestionFormDialog').then((m) => m.QuestionFormDialog));

/** Chưa mở hộp thoại; `'new'` là thêm câu mới; còn lại là câu đang sửa. */
type Editing = Question | 'new' | null;

type TypeFilter = QuestionType | 'ALL';

/** Hộp thoại đặt tên đang mở: tạo môn, đổi tên môn, tạo chuyên đề trong môn, đổi tên chuyên đề. */
type Naming =
    | { kind: 'createSubject' }
    | { kind: 'renameSubject'; subject: Subject }
    | { kind: 'createTopic'; subject: Subject }
    | { kind: 'renameTopic'; topic: Topic; subject: Subject };

/** Tối đa số câu phân loại một lần, như backend. */
const MAX_CLASSIFY = 100;

/** Phần đang xem nằm trên URL (`?subject=`, `?topic=`, `?unclassified=1`), để tải lại hay gửi link vẫn đúng chỗ. */
function scopeFromParams(params: URLSearchParams): BankScope {
    const topic = Number(params.get('topic'));
    if (Number.isInteger(topic) && topic > 0) {
        return { kind: 'topic', id: topic };
    }
    const subject = Number(params.get('subject'));
    if (Number.isInteger(subject) && subject > 0) {
        return { kind: 'subject', id: subject };
    }
    return params.get('unclassified') === '1' ? { kind: 'unclassified' } : { kind: 'all' };
}

function scopeFilter(scope: BankScope): QuestionFilter {
    switch (scope.kind) {
        case 'subject':
            return { subjectId: scope.id };
        case 'topic':
            return { topicId: scope.id };
        case 'unclassified':
            return { unclassified: true };
        default:
            return {};
    }
}

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
    { value: 'ALL', label: 'Mọi loại' },
    { value: 'SINGLE_CHOICE', label: QUESTION_TYPE_LABELS.SINGLE_CHOICE },
    { value: 'MULTIPLE_CHOICE', label: QUESTION_TYPE_LABELS.MULTIPLE_CHOICE },
    { value: 'TRUE_FALSE', label: QUESTION_TYPE_LABELS.TRUE_FALSE },
    { value: 'SHORT_ANSWER', label: QUESTION_TYPE_LABELS.SHORT_ANSWER },
];

export function QuestionListPage() {
    useDocumentTitle('Ngân hàng câu hỏi');
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const [keyword, setKeyword] = useState('');
    const [type, setType] = useState<TypeFilter>('ALL');
    const [unused, setUnused] = useState(false);
    const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
    const [page, setPage] = useState(0);
    const [editing, setEditing] = useState<Editing>(null);
    const [importing, setImporting] = useState(false);
    const [naming, setNaming] = useState<Naming | null>(null);
    const [drawerOpen, setDrawerOpen] = useState(false);
    /** Câu đang chọn để phân loại hàng loạt, giữ qua các trang. */
    const [selected, setSelected] = useState<Set<number>>(new Set());
    const [classifying, setClassifying] = useState(false);
    /** Câu hiện thu gọn để lướt nhanh. `toggled` là các câu ngược với `allOpen`, nên nút mở tất cả áp dụng cho cả các trang sau. */
    const [allOpen, setAllOpen] = useState(false);
    const [toggled, setToggled] = useState<Set<number>>(new Set());
    const [params, setParams] = useSearchParams();
    const scope = useMemo(() => scopeFromParams(params), [params]);
    const subjectsQuery = useSubjects();
    const subjects = useMemo(() => subjectsQuery.data ?? [], [subjectsQuery.data]);
    const currentSubject = scope.kind === 'subject'
        ? subjects.find((subject) => subject.id === scope.id)
        : scope.kind === 'topic'
            ? subjects.find((subject) => subject.topics.some((topic) => topic.id === scope.id))
            : undefined;
    const currentTopic = scope.kind === 'topic' ? currentSubject?.topics.find((topic) => topic.id === scope.id) : undefined;
    /** Lỗi xóa của từng câu, hiện ngay dưới câu đó. */
    const [deleteErrors, setDeleteErrors] = useState<Record<number, string>>({});
    const search = useDebouncedValue(keyword.trim(), 300);
    const filtered = search !== '' || type !== 'ALL' || unused || difficulty !== null || scope.kind !== 'all';
    useCreateFromUrl(true, () => setEditing('new'));

    const questions = useQuery({
        queryKey: ['questions', page, search, type, unused, difficulty, scope],
        queryFn: () => listQuestions(page, search, {
            ...scopeFilter(scope),
            type: type === 'ALL' ? null : type,
            unused,
            difficulty,
        }),
        placeholderData: keepPreviousData,
    });

    // Tìm từ khóa mới hoặc đổi bộ lọc thì quay về trang đầu.
    useEffect(() => setPage(0), [search, type, unused, difficulty, scope]);

    function selectScope(next: BankScope): void {
        setDrawerOpen(false);
        setParams(() => {
            const query = new URLSearchParams();
            if (next.kind === 'subject') {
                query.set('subject', String(next.id));
            } else if (next.kind === 'topic') {
                query.set('topic', String(next.id));
            } else if (next.kind === 'unclassified') {
                query.set('unclassified', '1');
            }
            return query;
        });
    }

    /** Câu, môn hay chuyên đề đổi thì số câu trên cây cũng đổi. */
    function refresh(): void {
        void queryClient.invalidateQueries({ queryKey: ['questions'] });
        void queryClient.invalidateQueries({ queryKey: SUBJECTS_KEY });
    }

    function toggleSelected(id: number, checked: boolean): void {
        setSelected((current) => {
            const next = new Set(current);
            if (checked) {
                next.add(id);
            } else {
                next.delete(id);
            }
            return next;
        });
    }

    function confirmDeleteScope(): void {
        const target = currentTopic !== undefined
            ? { label: `chuyên đề "${currentTopic.name}"`, run: () => deleteTopic(currentTopic.id) }
            : currentSubject !== undefined
                ? { label: `môn "${currentSubject.name}"`, run: () => deleteSubject(currentSubject.id) }
                : null;
        if (target === null) {
            return;
        }
        modal.confirm({
            title: `Xóa ${target.label}?`,
            content: currentTopic !== undefined
                ? 'Chỉ xóa được chuyên đề không còn câu hỏi.'
                : 'Chỉ xóa được môn không còn chuyên đề.',
            okText: 'Xóa',
            okButtonProps: { danger: true },
            cancelText: 'Hủy',
            onOk: () => target.run()
                .then(() => {
                    message.success('Đã xóa');
                    selectScope(currentTopic !== undefined && currentSubject !== undefined
                        ? { kind: 'subject', id: currentSubject.id }
                        : { kind: 'all' });
                    refresh();
                })
                .catch((error: unknown) => {
                    message.error(error instanceof ApiError ? error.message : 'Không xóa được');
                }),
        });
    }

    // Xóa câu cuối cùng của trang cuối thì lùi về trang trước.
    const data = questions.data;
    useEffect(() => {
        if (data !== undefined && data.content.length === 0 && data.page > 0) {
            setPage(data.page - 1);
        }
    }, [data]);

    const remove = useMutation({
        mutationFn: (question: Question) => deleteQuestion(question.id),
        onSuccess: (_, question) => {
            message.success('Đã xóa câu hỏi');
            toggleSelected(question.id, false);
            refresh();
        },
        onError: (error, question) => {
            const text = error instanceof ApiError ? error.message : 'Không xóa được câu hỏi';
            setDeleteErrors((errors) => ({ ...errors, [question.id]: text }));
        },
    });

    function confirmDelete(question: Question): void {
        setDeleteErrors(({ [question.id]: _, ...rest }) => rest);
        modal.confirm({
            title: 'Xóa câu hỏi này?',
            content: <MathText text={question.content} />,
            okText: 'Xóa',
            okButtonProps: { danger: true },
            cancelText: 'Hủy',
            onOk: () => remove.mutateAsync(question).catch(() => undefined),
        });
    }

    function onSaved(): void {
        message.success('Đã lưu câu hỏi');
        setEditing(null);
        refresh();
    }

    const scopeTitle = currentTopic?.name ?? currentSubject?.name
        ?? (scope.kind === 'unclassified' ? 'Câu chưa phân loại' : 'Ngân hàng câu hỏi');
    const nav = (
        <SubjectNav
            subjects={subjects}
            scope={scope}
            onSelect={selectScope}
            onCreateSubject={() => setNaming({ kind: 'createSubject' })}
        />
    );
    const pageItems = questions.data?.content ?? [];
    const allOnPageSelected = pageItems.length > 0 && pageItems.every((question) => selected.has(question.id));

    return (
        <div className={sideNav.layout}>
            <aside className={sideNav.sidebar}>{nav}</aside>

            <Flex vertical gap={20} className={sideNav.main}>
                <PageHeader
                    breadcrumb={scope.kind !== 'all' ? (
                        <Breadcrumb
                            items={[
                                { title: <a onClick={() => selectScope({ kind: 'all' })}>Ngân hàng câu hỏi</a> },
                                ...(currentTopic !== undefined && currentSubject !== undefined
                                    ? [{
                                        title: <a onClick={() => selectScope({ kind: 'subject', id: currentSubject.id })}>{currentSubject.name}</a>,
                                    }]
                                    : []),
                                { title: scopeTitle },
                            ]}
                        />
                    ) : undefined}
                    title={scopeTitle}
                    subtitle={data !== undefined
                        ? (filtered ? `${data.totalElements} câu khớp bộ lọc` : `${data.totalElements} câu hỏi trong kho`)
                        : undefined}
                    tags={currentSubject !== undefined ? (
                        <Dropdown
                            trigger={['click']}
                            menu={{
                                items: [
                                    { key: 'rename', label: currentTopic !== undefined ? 'Đổi tên chuyên đề' : 'Đổi tên môn' },
                                    { type: 'divider' },
                                    { key: 'delete', label: currentTopic !== undefined ? 'Xóa chuyên đề' : 'Xóa môn', danger: true },
                                ],
                                onClick: ({ key }) => {
                                    if (key === 'rename') {
                                        setNaming(currentTopic !== undefined
                                            ? { kind: 'renameTopic', topic: currentTopic, subject: currentSubject }
                                            : { kind: 'renameSubject', subject: currentSubject });
                                    } else {
                                        confirmDeleteScope();
                                    }
                                },
                            }}
                        >
                            <Button type="text" icon={<MoreOutlined />} aria-label={`Thao tác với ${scopeTitle}`} />
                        </Dropdown>
                    ) : undefined}
                    extra={(
                        <>
                            <Button className={sideNav.drawerButton} icon={<BookOutlined />} onClick={() => setDrawerOpen(true)}>
                                Môn › Chuyên đề
                            </Button>
                            {currentSubject !== undefined && currentTopic === undefined && (
                                <Button icon={<PlusOutlined />} onClick={() => setNaming({ kind: 'createTopic', subject: currentSubject })}>
                                    Chuyên đề mới
                                </Button>
                            )}
                            <Button icon={<UploadOutlined />} onClick={() => setImporting(true)}>Nhập nhiều câu</Button>
                            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>Thêm câu hỏi</Button>
                        </>
                    )}
                />

                <div className={styles.toolbar}>
                    <Input
                        id="question-search"
                        allowClear
                        className={styles.searchInput}
                        aria-label="Tìm theo nội dung"
                        prefix={<SearchOutlined aria-hidden="true" className={styles.searchIcon} />}
                        placeholder="Tìm câu hỏi theo nội dung (VD: hình lập phương)..."
                        value={keyword}
                        onChange={(e) => setKeyword(e.target.value)}
                    />
                    <div className={styles.filterGroup}>
                        <Select<TypeFilter>
                            aria-label="Lọc theo loại câu"
                            className={styles.typeFilter}
                            options={TYPE_FILTERS}
                            value={type}
                            onChange={setType}
                        />
                        <Select<Difficulty>
                            aria-label="Lọc theo mức độ"
                            className={styles.difficultyFilter}
                            allowClear
                            placeholder="Mọi mức độ"
                            value={difficulty ?? undefined}
                            onChange={(value) => setDifficulty(value ?? null)}
                            options={DIFFICULTIES.map((value) => ({ value, label: DIFFICULTY_LABELS[value] }))}
                        />
                        <Checkbox checked={unused} onChange={(e) => setUnused(e.target.checked)}>
                            Chưa dùng trong đề nào
                        </Checkbox>
                    </div>
                </div>

                {selected.size > 0 && (
                    <div className={styles.selectionBar} role="status">
                        <span>Đã chọn <strong>{selected.size}</strong> câu</span>
                        <Flex gap={8} wrap>
                            <Button
                                type="primary"
                                icon={<TagsOutlined />}
                                disabled={selected.size > MAX_CLASSIFY}
                                title={selected.size > MAX_CLASSIFY ? `Mỗi lần phân loại tối đa ${MAX_CLASSIFY} câu` : undefined}
                                onClick={() => setClassifying(true)}
                            >
                                Phân loại
                            </Button>
                            <Button onClick={() => setSelected(new Set())}>Bỏ chọn</Button>
                        </Flex>
                    </div>
                )}

                {questions.isError && <QueryError error={questions.error} onRetry={() => void questions.refetch()} />}

                {questions.isPending && <CardListSkeleton leaf={false} />}

                {data !== undefined && data.content.length === 0 && (filtered ? (
                    <div className={styles.empty}>
                        <EmptyState
                            compact
                            icon={search === '' ? <FilterOutlined /> : <SearchOutlined />}
                            title={search === '' ? 'Không có câu nào khớp bộ lọc.' : `Không có câu nào khớp "${search}".`}
                        />
                    </div>
                ) : <GettingStarted />)}

                {data !== undefined && data.content.length > 0 && (
                    <>
                        <div className={styles.listHead}>
                            <Checkbox
                                checked={allOnPageSelected}
                                indeterminate={!allOnPageSelected && pageItems.some((question) => selected.has(question.id))}
                                onChange={(e) => pageItems.forEach((question) => toggleSelected(question.id, e.target.checked))}
                            >
                                Chọn cả trang
                            </Checkbox>
                            <Button
                                type="text"
                                onClick={() => {
                                    setAllOpen(!allOpen);
                                    setToggled(new Set());
                                }}
                            >
                                {allOpen ? 'Thu gọn tất cả' : 'Xem mọi đáp án'}
                            </Button>
                        </div>
                        <ul className={styles.list}>
                            {data.content.map((question, index) => {
                                const open = allOpen !== toggled.has(question.id);
                                const number = page * PAGE_SIZE + index + 1;
                                const hasImage = question.imageUrl !== null || question.optionImageUrls?.some((url) => url !== null) === true;
                                const snippet = question.content.trim().slice(0, 50);
                                const deleteLabel = snippet !== ''
                                    ? `Xóa câu hỏi ${number}: ${snippet}`
                                    : `Xóa câu hỏi ${number}`;
                                return (
                                    <li key={question.id} className={styles.item}>
                                        <div className={styles.itemTop}>
                                            <div className={styles.badges}>
                                                <Checkbox
                                                    checked={selected.has(question.id)}
                                                    onChange={(e) => toggleSelected(question.id, e.target.checked)}
                                                    aria-label={`Chọn câu hỏi ${number}`}
                                                />
                                                <span className={styles.typeBadge}>
                                                    {QUESTION_TYPE_LABELS[question.type]}
                                                </span>
                                                <ClassificationBadges question={question} subjects={subjects} />
                                                {!open && hasImage && <span className={styles.typeBadge}>Có hình</span>}
                                            </div>
                                            <div className={styles.rowActions}>
                                                <Button
                                                    type="text"
                                                    size="small"
                                                    icon={<DownOutlined className={open ? styles.chevronOpen : styles.chevron} />}
                                                    iconPlacement="end"
                                                    aria-expanded={open}
                                                    aria-label={`${open ? 'Thu gọn' : 'Xem đáp án'} câu hỏi ${number}`}
                                                    className={styles.editButton}
                                                    onClick={() => setToggled((ids) => {
                                                        const next = new Set(ids);
                                                        if (!next.delete(question.id)) {
                                                            next.add(question.id);
                                                        }
                                                        return next;
                                                    })}
                                                >
                                                    {open ? 'Thu gọn' : 'Xem đáp án'}
                                                </Button>
                                                <Button
                                                    type="text"
                                                    size="small"
                                                    icon={<EditOutlined />}
                                                    className={styles.editButton}
                                                    onClick={() => setEditing(question)}
                                                >
                                                    Sửa
                                                </Button>
                                                <Tooltip title="Xóa câu hỏi">
                                                    <Button
                                                        type="text"
                                                        size="small"
                                                        danger
                                                        icon={<DeleteOutlined />}
                                                        aria-label={deleteLabel}
                                                        onClick={() => confirmDelete(question)}
                                                    />
                                                </Tooltip>
                                            </div>
                                        </div>
                                        <div className={styles.body}>
                                            <div className={open ? styles.content : styles.contentShort}>
                                                <MathText text={question.content} />
                                            </div>
                                            {open && (
                                                <>
                                                    <QuestionImage url={question.imageUrl} thumbnail />
                                                    <QuestionOptions question={question} />
                                                    {question.explanation !== null && (
                                                        <ExplanationBox text={question.explanation} compact />
                                                    )}
                                                </>
                                            )}
                                            {deleteErrors[question.id] !== undefined && (
                                                <div role="alert" className={styles.error}>{deleteErrors[question.id]}</div>
                                            )}
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                        <Flex wrap justify="space-between" align="center" gap={12}>
                            <Typography.Text type="secondary">{data.totalElements} câu hỏi</Typography.Text>
                            <Pagination
                                current={data.page + 1}
                                pageSize={PAGE_SIZE}
                                total={data.totalElements}
                                showSizeChanger={false}
                                hideOnSinglePage
                                onChange={(next) => setPage(next - 1)}
                            />
                        </Flex>
                    </>
                )}

            </Flex>

            <Drawer
                title="Môn › Chuyên đề"
                placement="left"
                size={300}
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                className={sideNav.drawer}
            >
                {nav}
            </Drawer>

            {importing && (
                <BulkImportDialog
                    defaultTopicId={currentTopic?.id ?? null}
                    onClose={() => setImporting(false)}
                    onSaved={(saved) => {
                        message.success(`Đã lưu ${saved.length} câu hỏi`);
                        setImporting(false);
                        refresh();
                    }}
                />
            )}

            {editing !== null && (
                <QuestionFormDialog
                    question={editing === 'new' ? null : editing}
                    defaultTopicId={currentTopic?.id ?? null}
                    onClose={() => setEditing(null)}
                    onSaved={onSaved}
                />
            )}

            {classifying && (
                <ClassifyDialog
                    subjects={subjects}
                    questionIds={[...selected]}
                    onClose={() => setClassifying(false)}
                    onDone={() => {
                        message.success(`Đã phân loại ${selected.size} câu`);
                        setClassifying(false);
                        setSelected(new Set());
                        refresh();
                    }}
                />
            )}

            {naming !== null && (
                <ScopeNameDialog
                    naming={naming}
                    onClose={() => setNaming(null)}
                    onDone={(created) => {
                        setNaming(null);
                        refresh();
                        if (created !== undefined) {
                            selectScope(created);
                        }
                    }}
                />
            )}
        </div>
    );
}

/** Chuyên đề và mức độ của câu, hoặc "Chưa phân loại" khi thiếu cả hai. */
function ClassificationBadges({ question, subjects }: { question: Question; subjects: Subject[] }) {
    const path = topicPath(subjects, question.topicId);
    if (path === null && question.difficulty === null) {
        return <span className={styles.unclassifiedBadge}>Chưa phân loại</span>;
    }
    return (
        <>
            {path !== null && <span className={styles.topicBadge}>{path}</span>}
            {question.difficulty !== null && (
                <span className={styles.difficultyBadge}>{DIFFICULTY_LABELS[question.difficulty]}</span>
            )}
        </>
    );
}

/** Hộp thoại đặt tên cho môn hoặc chuyên đề; tạo mới xong thì chuyển sang xem môn, chuyên đề đó. */
function ScopeNameDialog({ naming, onClose, onDone }: {
    naming: Naming;
    onClose: () => void;
    onDone: (created?: BankScope) => void;
}) {
    switch (naming.kind) {
        case 'createSubject':
            return (
                <NameDialog
                    title="Môn mới"
                    okText="Tạo môn"
                    label="Tên môn"
                    placeholder="Ví dụ: Toán 7, Vật lý 12"
                    save={createSubject}
                    onClose={onClose}
                    onDone={(subject) => onDone({ kind: 'subject', id: (subject as Subject).id })}
                />
            );
        case 'renameSubject':
            return (
                <NameDialog
                    title="Đổi tên môn"
                    okText="Lưu"
                    label="Tên môn"
                    placeholder="Ví dụ: Toán 7"
                    initialName={naming.subject.name}
                    save={(name) => renameSubject(naming.subject.id, name)}
                    onClose={onClose}
                    onDone={() => onDone()}
                />
            );
        case 'createTopic':
            return (
                <NameDialog
                    title="Chuyên đề mới"
                    okText="Tạo chuyên đề"
                    label="Tên chuyên đề"
                    placeholder="Ví dụ: Số hữu tỉ"
                    extra={`Thuộc môn: ${naming.subject.name}`}
                    save={(name) => createTopic(naming.subject.id, name)}
                    onClose={onClose}
                    onDone={(topic) => onDone({ kind: 'topic', id: (topic as Topic).id })}
                />
            );
        case 'renameTopic':
            return (
                <NameDialog
                    title="Đổi tên chuyên đề"
                    okText="Lưu"
                    label="Tên chuyên đề"
                    placeholder="Ví dụ: Số hữu tỉ"
                    extra={`Thuộc môn: ${naming.subject.name}`}
                    initialName={naming.topic.name}
                    save={(name) => renameTopic(naming.topic.id, name)}
                    onClose={onClose}
                    onDone={() => onDone()}
                />
            );
    }
}
