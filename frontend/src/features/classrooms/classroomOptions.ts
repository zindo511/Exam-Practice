import type { Classroom } from './api';

export type NamedClass = { id: number; name: string };

/**
 * Lựa chọn của ô chọn lớp: các lớp đang dùng kèm sĩ số, rồi tới lớp đang được giao mà đã lưu trữ (giữ lại hoặc bỏ
 * được, nhưng bỏ rồi thì không giao lại được).
 */
export function classroomOptions(
    classrooms: Pick<Classroom, 'id' | 'name' | 'memberCount'>[],
    assigned: NamedClass[],
): { value: number; label: string }[] {
    const active = new Set(classrooms.map((classroom) => classroom.id));
    return [
        ...classrooms.map((c) => ({ value: c.id, label: `${c.name} (${c.memberCount} học sinh)` })),
        ...assigned
            .filter((c) => !active.has(c.id))
            .map((c) => ({ value: c.id, label: `${c.name} (đã lưu trữ)` })),
    ];
}

/** Hai danh sách có cùng các lớp không, không kể thứ tự; để biết có gì cần lưu. */
export function sameClasses(a: number[], b: number[]): boolean {
    const ids = new Set(b);
    return a.length === b.length && a.every((id) => ids.has(id));
}
