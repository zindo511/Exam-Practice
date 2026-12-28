import { useEffect, useState } from 'react';
import { Alert, App, Breadcrumb, Button, Drawer, Dropdown, Flex, Input, Table, Typography } from 'antd';
import {
    FileTextOutlined,
    FolderAddOutlined,
    FolderOutlined,
    MoreOutlined,
    PlusOutlined,
    SearchOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { cardTableClass, labelCell } from '../../shared/cardTable';
import { EmptyState } from '../../shared/EmptyState';
import { PageHeader } from '../../shared/PageHeader';
import { QueryError } from '../../shared/QueryError';
import { TableSkeleton } from '../../shared/Skeletons';
import { useCreateFromUrl } from '../../shared/useCreateFromUrl';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { usePage } from '../../shared/usePage';
import { deleteExam, listExams, listRecentExams, moveExam, PAGE_SIZE, type Exam } from './api';
import { CreateExamDialog } from './CreateExamDialog';
import { FolderNameDialog, type FolderNameTarget } from './FolderNameDialog';
import { FolderNav } from './FolderNav';
import {
    canMoveFolder,
    childrenOf,
    deleteFolder,
    depthOf,
    FOLDERS_KEY,
    listFolders,
    MAX_FOLDER_DEPTH,
    pathLabel,
    pathOf,
    totalExamCount,
    updateFolder,
    type ExamFolder,
} from './folders';
import { MoveDialog } from './MoveDialog';
import sideNav from '../../shared/sideNav.module.css';
import styles from './ExamListPage.module.css';

const DATE = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Số đề ở mục "Đề sửa gần đây". */
const RECENT_SIZE = 5;

/** Đang chuyển một đề hoặc một thư mục. */
type Moving = { kind: 'exam'; exam: Exam } | { kind: 'folder'; folder: ExamFolder };

/** Link tới một thư mục của trang này; `null` là "Thư mục gốc". */
function folderUrl(id: number | null): string {
    return id === null ? '/teacher/exams' : `/teacher/exams?folder=${id}`;
}

/**
 * Trang Đề thi: cây thư mục bên trái, bên phải là thư mục đang mở với thư mục con và đề của nó (ADR-0028).
 * Thư mục đang mở nằm trên URL (`?folder=`). Ô tìm kiếm tìm trong mọi thư mục.
 */
export function ExamListPage() {
    useDocumentTitle('Đề thi');
    const { message, modal } = App.useApp();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const folderParam = Number(params.get('folder'));
    const selectedId = Number.isInteger(folderParam) && folderParam > 0 ? folderParam : null;

    const [keyword, setKeyword] = useState('');
    const [creatingExam, setCreatingExam] = useState(false);
    const [naming, setNaming] = useState<FolderNameTarget | null>(null);
    const [moving, setMoving] = useState<Moving | null>(null);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const search = useDebouncedValue(keyword.trim(), 300);
    const [page, setPage] = usePage(search, selectedId);
    const searching = search !== '';

    const foldersQuery = useQuery({ queryKey: FOLDERS_KEY, queryFn: listFolders });
    const folders = foldersQuery.data ?? [];
    const current = selectedId === null ? undefined : folders.find((folder) => folder.id === selectedId);
    const missingFolder = selectedId !== null && foldersQuery.isSuccess && current === undefined;
    // Link từ màn bắt đầu: mỗi đề nằm trong một thư mục, nên chưa có thư mục thì tạo thư mục trước.
    useCreateFromUrl(foldersQuery.isSuccess, () => {
        if (folders.length === 0) {
            setNaming({ kind: 'create', parentId: null });
        } else {
            setCreatingExam(true);
        }
    });

    const exams = useQuery({
        queryKey: ['exams', searching ? null : selectedId, page, search],
        queryFn: () => listExams(page, search, selectedId ?? undefined),
        enabled: searching || (selectedId !== null && !missingFolder),
        placeholderData: keepPreviousData,
    });

    const atRoot = selectedId === null && !searching;
    const recent = useQuery({
        queryKey: ['exams', 'recent'],
        queryFn: () => listRecentExams(RECENT_SIZE),
        enabled: atRoot,
    });

    // Xóa đề cuối cùng của trang cuối thì lùi về trang trước.
    const data = exams.data;
    useEffect(() => {
        if (data !== undefined && data.content.length === 0 && data.page > 0) {
            setPage(data.page - 1);
        }
    }, [data]);

    function refresh(): void {
        void queryClient.invalidateQueries({ queryKey: ['exams'] });
        void queryClient.invalidateQueries({ queryKey: FOLDERS_KEY });
    }

    function openFolder(id: number | null): void {
        setDrawerOpen(false);
        setKeyword('');
        navigate(folderUrl(id));
    }

    const removeExam = useMutation({
        mutationFn: (exam: Exam) => deleteExam(exam.id),
        onSuccess: () => {
            message.success('Đã xóa đề');
            refresh();
        },
        onError: (error) => message.error(error.message),
    });

    const removeFolder = useMutation({
        mutationFn: (folder: ExamFolder) => deleteFolder(folder.id),
        onSuccess: (_, folder) => {
            message.success('Đã xóa thư mục');
            refresh();
            navigate(folderUrl(folder.parentId));
        },
        onError: (error) => message.error(error.message),
    });

    function confirmDeleteExam(exam: Exam): void {
        modal.confirm({
            title: `Xóa đề "${exam.title}"?`,
            content: 'Kỳ thi đã lên lịch từ đề này sẽ không mở được. Kỳ thi đã mở hoặc đã kết thúc không bị ảnh hưởng.',
            okText: 'Xóa',
            okButtonProps: { danger: true },
            cancelText: 'Hủy',
            onOk: () => removeExam.mutateAsync(exam).catch(() => undefined),
        });
    }

    function confirmDeleteFolder(folder: ExamFolder): void {
        if (childrenOf(folders, folder.id).length > 0 || folder.examCount > 0) {
            modal.info({
                title: 'Thư mục chưa trống',
                content: 'Hãy chuyển hoặc xóa các đề và thư mục con bên trong trước khi xóa thư mục này.',
                okText: 'Đã hiểu',
            });
            return;
        }
        modal.confirm({
            title: `Xóa thư mục "${folder.name}"?`,
            content: 'Thư mục đang trống.',
            okText: 'Xóa',
            okButtonProps: { danger: true },
            cancelText: 'Hủy',
            onOk: () => removeFolder.mutateAsync(folder).catch(() => undefined),
        });
    }

    /** Danh sách gồm đề của nhiều thư mục thì thêm cột thư mục. */
    const columns = (showFolder: boolean): ColumnsType<Exam> => [
        {
            title: 'Tên đề',
            key: 'title',
            render: (_, exam) => (
                <>
                    <Link to={`/teacher/exams/${exam.id}`} className={styles.title}>{exam.title}</Link>
                    {exam.questionCount === 0 && (
                        <div className={styles.warning}>Chưa có câu nào, chưa dùng được cho kỳ thi.</div>
                    )}
                </>
            ),
        },
        ...(showFolder ? [{
            title: 'Thư mục',
            key: 'folder',
            width: 150,
            ...labelCell('Thư mục'),
            render: (_: unknown, exam: Exam) => (
                <Link to={folderUrl(exam.folderId)} className={styles.folderLink} onClick={() => setKeyword('')}>
                    <FolderOutlined aria-hidden="true" /> {pathLabel(folders, exam.folderId)}
                </Link>
            ),
        }] : []),
        { title: 'Số câu', key: 'questionCount', dataIndex: 'questionCount', width: 80, ...labelCell('Số câu') },
        { title: 'Thời lượng', key: 'duration', width: 104, ...labelCell('Thời lượng'), render: (_, exam) => `${exam.durationMinutes} phút` },
        { title: 'Sửa lần cuối', key: 'updatedAt', width: 124, ...labelCell('Sửa lần cuối'), render: (_, exam) => DATE.format(new Date(exam.updatedAt)) },
        {
            key: 'actions',
            width: 64,
            align: 'right',
            render: (_, exam) => (
                <Dropdown
                    trigger={['click']}
                    menu={{
                        items: [
                            { key: 'move', label: 'Chuyển tới thư mục khác' },
                            { type: 'divider' },
                            { key: 'delete', label: 'Xóa đề', danger: true },
                        ],
                        onClick: ({ key }) => (key === 'move'
                            ? setMoving({ kind: 'exam', exam })
                            : confirmDeleteExam(exam)),
                    }}
                >
                    <Button type="text" icon={<MoreOutlined />} aria-label={`Thao tác với đề ${exam.title}`} />
                </Dropdown>
            ),
        },
    ];

    const nav = (
        <FolderNav
            folders={folders}
            selectedId={selectedId}
            onSelect={openFolder}
            onCreate={() => {
                setDrawerOpen(false);
                setNaming({ kind: 'create', parentId: null });
            }}
        />
    );

    const subfolders = childrenOf(folders, selectedId);
    const canNest = depthOf(folders, selectedId) < MAX_FOLDER_DEPTH;

    function folderCards() {
        if (subfolders.length === 0) {
            return null;
        }
        return (
            <section aria-label={selectedId === null ? 'Thư mục gốc' : 'Thư mục con'}>
                <h2 className={styles.sectionTitle}>{selectedId === null ? 'Thư mục gốc' : 'Thư mục con'}</h2>
                <ul className={styles.folderGrid}>
                    {subfolders.map((folder) => {
                        const inner = childrenOf(folders, folder.id).length;
                        const total = totalExamCount(folders, folder.id);
                        return (
                            <li key={folder.id}>
                                <Link to={folderUrl(folder.id)} className={styles.folderCard}>
                                    <FolderOutlined aria-hidden="true" className={styles.folderIcon} />
                                    <span className={styles.folderText}>
                                        <Typography.Text
                                            className={styles.folderName}
                                            ellipsis={{ tooltip: folder.name }}
                                        >
                                            {folder.name}
                                        </Typography.Text>
                                        <span className={styles.folderMeta}>
                                            {total} đề{inner > 0 ? ` · ${inner} thư mục con` : ''}
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </section>
        );
    }

    /** Lỗi hay đang tải thì không hiện gì: đây chỉ là lối tắt, thư mục bên dưới vẫn dùng được. */
    function recentExams() {
        if (recent.data === undefined || recent.data.length === 0) {
            return null;
        }
        return (
            <section aria-labelledby="recent-exams">
                <h2 id="recent-exams" className={styles.sectionTitle}>Đề sửa gần đây</h2>
                <Table<Exam>
                    className={`${styles.table} ${cardTableClass}`}
                    rowKey="id"
                    // Chỉ để mở lại nhanh, nên bỏ số câu và thời lượng cho gọn, nhất là trên điện thoại.
                    columns={columns(true).filter(({ key }) => key !== 'questionCount' && key !== 'duration')}
                    dataSource={recent.data}
                    scroll={{ x: 560 }}
                    pagination={false}
                />
            </section>
        );
    }

    function examTable() {
        if (exams.isError) {
            return <QueryError error={exams.error} onRetry={() => void exams.refetch()} />;
        }
        if (data === undefined) {
            return <TableSkeleton />;
        }
        if (!searching && data.totalElements === 0) {
            if (subfolders.length > 0) {
                return (
                    <section aria-label="Đề">
                        <h2 className={styles.sectionTitle}>Đề</h2>
                        <div className={styles.emptyCard}>
                            <EmptyState
                                compact
                                icon={<FileTextOutlined />}
                                title="Thư mục này chưa có đề trực tiếp"
                                description="Các đề đang nằm trong thư mục con ở trên, hoặc bạn có thể tạo đề ngay tại đây."
                                actions={(
                                    <Button icon={<PlusOutlined />} onClick={() => setCreatingExam(true)}>
                                        Tạo đề trong thư mục này
                                    </Button>
                                )}
                            />
                        </div>
                    </section>
                );
            }
            return (
                <div className={styles.emptyCard}>
                    <EmptyState
                        icon={<FileTextOutlined />}
                        title="Thư mục này chưa có đề"
                        description="Tạo đề rồi chọn câu từ ngân hàng câu hỏi, hoặc chuyển đề từ thư mục khác vào đây."
                        actions={(
                            <>
                                <Button type="primary" onClick={() => setCreatingExam(true)}>Tạo đề</Button>
                                {canNest && (
                                    <Button onClick={() => setNaming({ kind: 'create', parentId: selectedId })}>
                                        Thư mục con mới
                                    </Button>
                                )}
                            </>
                        )}
                    />
                </div>
            );
        }
        return (
            <section aria-label="Đề">
                {!searching && subfolders.length > 0 && <h2 className={styles.sectionTitle}>Đề</h2>}
                <Table<Exam>
                    className={`${styles.table} ${cardTableClass}`}
                    rowKey="id"
                    columns={columns(searching)}
                    dataSource={data.content}
                    loading={exams.isFetching && exams.isPlaceholderData}
                    scroll={{ x: searching ? 680 : 560 }}
                    locale={{
                        emptyText: (
                            <EmptyState
                                compact
                                icon={<SearchOutlined />}
                                title={`Không có đề nào khớp "${search}".`}
                            />
                        ),
                    }}
                    pagination={{
                        current: data.page + 1,
                        pageSize: PAGE_SIZE,
                        total: data.totalElements,
                        showSizeChanger: false,
                        hideOnSinglePage: true,
                        showTotal: (total) => `${total} đề`,
                        onChange: (next) => setPage(next - 1),
                    }}
                />
            </section>
        );
    }

    function content() {
        if (foldersQuery.isError) {
            return <QueryError error={foldersQuery.error} onRetry={() => void foldersQuery.refetch()} />;
        }
        if (foldersQuery.isPending) {
            return <TableSkeleton />;
        }
        if (searching) {
            return examTable();
        }
        if (missingFolder) {
            return (
                <Alert
                    type="warning"
                    showIcon
                    title="Không tìm thấy thư mục này, có thể nó đã bị xóa."
                    action={<Button onClick={() => openFolder(null)}>Về thư mục gốc</Button>}
                />
            );
        }
        if (selectedId === null) {
            return folders.length === 0 ? (
                <EmptyState
                    icon={<FolderOutlined />}
                    title="Chưa có thư mục nào"
                    description="Mỗi đề nằm trong một thư mục. Tạo thư mục theo khối, lớp hoặc học kỳ, ví dụ “Lớp 10A1”, rồi tạo đề trong đó."
                    actions={(
                        <Button type="primary" onClick={() => setNaming({ kind: 'create', parentId: null })}>
                            Tạo thư mục
                        </Button>
                    )}
                />
            ) : (
                <>
                    {recentExams()}
                    {folderCards()}
                </>
            );
        }
        return (
            <>
                {folderCards()}
                {examTable()}
            </>
        );
    }

    const path = pathOf(folders, selectedId);

    return (
        <div className={sideNav.layout}>
            <aside className={sideNav.sidebar}>{nav}</aside>

            <Flex vertical gap={20} className={sideNav.main}>
                <PageHeader
                    breadcrumb={current !== undefined ? (
                        <Breadcrumb
                            items={[
                                { title: <Link to={folderUrl(null)}>Đề thi</Link> },
                                ...path.map((folder) => ({
                                    title: folder.id === current.id
                                        ? folder.name
                                        : <Link to={folderUrl(folder.id)}>{folder.name}</Link>,
                                })),
                            ]}
                        />
                    ) : undefined}
                    title={current?.name ?? 'Đề thi'}
                    subtitle={atRoot && folders.length > 0
                        ? 'Mở lại đề đang soạn, chọn thư mục, hoặc tìm đề trong mọi thư mục.'
                        : undefined}
                    tags={current !== undefined ? (
                        <Dropdown
                            trigger={['click']}
                            menu={{
                                items: [
                                    { key: 'rename', label: 'Đổi tên' },
                                    { key: 'move', label: 'Chuyển tới thư mục khác' },
                                    { type: 'divider' },
                                    { key: 'delete', label: 'Xóa thư mục', danger: true },
                                ],
                                onClick: ({ key }) => {
                                    if (key === 'rename') {
                                        setNaming({ kind: 'rename', folder: current });
                                    } else if (key === 'move') {
                                        setMoving({ kind: 'folder', folder: current });
                                    } else {
                                        confirmDeleteFolder(current);
                                    }
                                },
                            }}
                        >
                            <Button type="text" icon={<MoreOutlined />} aria-label={`Thao tác với thư mục ${current.name}`} />
                        </Dropdown>
                    ) : undefined}
                    extra={(
                        <>
                            <Button
                                className={sideNav.drawerButton}
                                icon={<FolderOutlined />}
                                onClick={() => setDrawerOpen(true)}
                            >
                                Thư mục
                            </Button>
                            {canNest && !missingFolder && (
                                <Button
                                    icon={<FolderAddOutlined />}
                                    onClick={() => setNaming({ kind: 'create', parentId: selectedId })}
                                >
                                    {selectedId === null ? 'Thư mục mới' : 'Thư mục con'}
                                </Button>
                            )}
                            {folders.length > 0 && (
                                <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreatingExam(true)}>Tạo đề</Button>
                            )}
                        </>
                    )}
                />

                {folders.length > 0 && (
                    <div className={styles.search}>
                        <Input
                            id="exam-search"
                            allowClear
                            aria-label="Tìm đề trong mọi thư mục"
                            prefix={<SearchOutlined aria-hidden="true" className={styles.searchIcon} />}
                            placeholder="Tìm đề trong mọi thư mục (VD: kiểm tra 15 phút)..."
                            value={keyword}
                            onChange={(e) => setKeyword(e.target.value)}
                        />
                    </div>
                )}

                {content()}
            </Flex>

            <Drawer
                title="Thư mục"
                placement="left"
                size={300}
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                className={sideNav.drawer}
            >
                {nav}
            </Drawer>

            {creatingExam && (
                <CreateExamDialog
                    folders={folders}
                    defaultFolderId={current?.id ?? null}
                    onClose={() => setCreatingExam(false)}
                    onCreated={(exam) => {
                        refresh();
                        navigate(`/teacher/exams/${exam.id}`);
                    }}
                />
            )}

            {naming !== null && (
                <FolderNameDialog
                    folders={folders}
                    target={naming}
                    onClose={() => setNaming(null)}
                    onDone={(folder) => {
                        setNaming(null);
                        refresh();
                        if (naming.kind === 'create') {
                            message.success(`Đã tạo thư mục "${folder.name}"`);
                            navigate(folderUrl(folder.id));
                        } else {
                            message.success('Đã đổi tên thư mục');
                        }
                    }}
                />
            )}

            {moving?.kind === 'exam' && (
                <MoveDialog
                    folders={folders}
                    title={`Chuyển đề "${moving.exam.title}"`}
                    currentId={moving.exam.folderId}
                    allowRoot={false}
                    onClose={() => setMoving(null)}
                    onMove={async (targetId) => {
                        await moveExam(moving.exam.id, targetId!);
                        message.success(`Đã chuyển đề tới "${pathLabel(folders, targetId)}"`);
                        refresh();
                    }}
                />
            )}

            {moving?.kind === 'folder' && (
                <MoveDialog
                    folders={folders}
                    title={`Chuyển thư mục "${moving.folder.name}"`}
                    currentId={moving.folder.parentId}
                    allowRoot
                    isDisabled={(id) => !canMoveFolder(folders, moving.folder.id, id)}
                    onClose={() => setMoving(null)}
                    onMove={async (targetId) => {
                        await updateFolder(moving.folder.id, { name: moving.folder.name, parentId: targetId });
                        message.success('Đã chuyển thư mục');
                        refresh();
                    }}
                />
            )}
        </div>
    );
}
