/** Chữ cái đầu của họ tên (tối đa 2) cho ô tròn đại diện, ví dụ "Nguyễn Văn An" thành "NA". */
export function initials(name: string | null | undefined): string {
    const words = (name ?? '').trim().split(/\s+/).filter((word) => word !== '');
    if (words.length === 0) {
        return '?';
    }
    const first = words[0]!.charAt(0);
    const last = words.length > 1 ? words[words.length - 1]!.charAt(0) : '';
    return (first + last).toLocaleUpperCase('vi');
}
