import { http } from '../../shared/http';

/** Thư mục xếp đề (ADR-0028). Backend trả danh sách phẳng; cây dựng ở đây theo `parentId`. */
export type ExamFolder = {
    id: number;
    /** `null` là thư mục gốc. */
    parentId: number | null;
    name: string;
    /** Số đề nằm trực tiếp trong thư mục, không tính thư mục con. */
    examCount: number;
};

export type FolderInput = { name: string; parentId: number | null };

/** Thư mục lồng tối đa 5 cấp, cùng giới hạn với backend. */
export const MAX_FOLDER_DEPTH = 5;

export const FOLDERS_KEY = ['exam-folders'] as const;

export function listFolders(): Promise<ExamFolder[]> {
    return http.get('/api/design/exam-folders');
}

export function createFolder(input: FolderInput): Promise<ExamFolder> {
    return http.post('/api/design/exam-folders', input);
}

/** Đổi tên và/hoặc chuyển sang thư mục cha khác. */
export function updateFolder(id: number, input: FolderInput): Promise<ExamFolder> {
    return http.put(`/api/design/exam-folders/${id}`, input);
}

/** Chỉ xóa được thư mục rỗng (`EXAM_FOLDER_NOT_EMPTY`). */
export function deleteFolder(id: number): Promise<void> {
    return http.delete(`/api/design/exam-folders/${id}`);
}

const byName = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });

/** Thư mục con trực tiếp, theo tên (số so như số: "Lớp 2" trước "Lớp 10"). */
export function childrenOf(folders: ExamFolder[], parentId: number | null): ExamFolder[] {
    return folders
        .filter((folder) => folder.parentId === parentId)
        .sort((a, b) => byName.compare(a.name, b.name));
}

/** Đường dẫn từ thư mục gốc tới thư mục `id` (gồm cả nó); rỗng nếu không có thư mục này. */
export function pathOf(folders: ExamFolder[], id: number | null): ExamFolder[] {
    const byId = new Map(folders.map((folder) => [folder.id, folder]));
    const path: ExamFolder[] = [];
    let current = id === null ? undefined : byId.get(id);
    while (current !== undefined && path.length <= folders.length) {
        path.unshift(current);
        current = current.parentId === null ? undefined : byId.get(current.parentId);
    }
    return path;
}

/** Ví dụ "Khối 10 › 10A1". */
export function pathLabel(folders: ExamFolder[], id: number | null): string {
    return pathOf(folders, id).map((folder) => folder.name).join(' › ');
}

/** Cấp của thư mục, gốc là 1; `null` (thư mục gốc ảo) là 0. */
export function depthOf(folders: ExamFolder[], id: number | null): number {
    return pathOf(folders, id).length;
}

/** Số cấp của cây con bắt đầu từ `id`, tính cả nó (thư mục lá là 1). */
export function heightOf(folders: ExamFolder[], id: number): number {
    const children = childrenOf(folders, id);
    return 1 + children.reduce((tallest, child) => Math.max(tallest, heightOf(folders, child.id)), 0);
}

/** `id` và mọi thư mục nằm trong nó. */
export function selfAndDescendants(folders: ExamFolder[], id: number): Set<number> {
    const result = new Set<number>([id]);
    let added = true;
    while (added) {
        added = false;
        for (const folder of folders) {
            if (folder.parentId !== null && result.has(folder.parentId) && !result.has(folder.id)) {
                result.add(folder.id);
                added = true;
            }
        }
    }
    return result;
}

/** Tổng số đề trong thư mục và mọi thư mục con. */
export function totalExamCount(folders: ExamFolder[], id: number): number {
    const ids = selfAndDescendants(folders, id);
    return folders.filter((folder) => ids.has(folder.id)).reduce((sum, folder) => sum + folder.examCount, 0);
}

/** Thư mục `folderId` chuyển được vào `targetId` (`null` là gốc) mà không vào chính nó và không quá 5 cấp. */
export function canMoveFolder(folders: ExamFolder[], folderId: number, targetId: number | null): boolean {
    if (targetId !== null && selfAndDescendants(folders, folderId).has(targetId)) {
        return false;
    }
    return depthOf(folders, targetId) + heightOf(folders, folderId) <= MAX_FOLDER_DEPTH;
}

/** Một nút cho `TreeSelect` của Ant Design. */
export type FolderOption = {
    value: number;
    title: string;
    disabled?: boolean;
    children: FolderOption[];
};

/** Cây chọn thư mục; `isDisabled` khóa những thư mục không chọn được (vẫn hiện để giữ cấu trúc cây). */
export function folderOptions(
    folders: ExamFolder[],
    isDisabled: (id: number) => boolean = () => false,
    parentId: number | null = null,
): FolderOption[] {
    return childrenOf(folders, parentId).map((folder) => ({
        value: folder.id,
        title: folder.name,
        disabled: isDisabled(folder.id),
        children: folderOptions(folders, isDisabled, folder.id),
    }));
}
