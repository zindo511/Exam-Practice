import { useQuery } from '@tanstack/react-query';
import { listSubjects, type Subject, type Topic } from './api';

/** Khóa cache của cây môn › chuyên đề; thêm, sửa, xóa câu hay chuyên đề thì làm mới khóa này. */
export const SUBJECTS_KEY = ['subjects'] as const;

/** Cây môn › chuyên đề của giáo viên (ADR-0035), dùng chung cho ngân hàng, form soạn câu và màn soạn đề. */
export function useSubjects() {
    return useQuery({ queryKey: SUBJECTS_KEY, queryFn: listSubjects });
}

export type TopicWithSubject = Topic & { subjectName: string };

/** Mọi chuyên đề kèm tên môn, theo thứ tự môn rồi chuyên đề. */
export function allTopics(subjects: Subject[]): TopicWithSubject[] {
    return subjects.flatMap((subject) => subject.topics.map((topic) => ({ ...topic, subjectName: subject.name })));
}

/** "Toán 7 › Số hữu tỉ"; `null` nếu câu chưa có chuyên đề hoặc chuyên đề không còn trong cây. */
export function topicPath(subjects: Subject[], topicId: number | null): string | null {
    if (topicId === null) {
        return null;
    }
    const topic = allTopics(subjects).find((item) => item.id === topicId);
    return topic === undefined ? null : `${topic.subjectName} › ${topic.name}`;
}

/** Tổng số câu của một môn, cộng các chuyên đề. */
export function subjectQuestionCount(subject: Subject): number {
    return subject.topics.reduce((sum, topic) => sum + topic.questionCount, 0);
}

/** Lựa chọn cho ô chọn chuyên đề: nhóm theo môn, môn chưa có chuyên đề thì bỏ qua. */
export function topicOptions(subjects: Subject[]) {
    return subjects
        .filter((subject) => subject.topics.length > 0)
        .map((subject) => ({
            label: subject.name,
            title: subject.name,
            options: subject.topics.map((topic) => ({
                value: topic.id,
                label: topic.name,
                /** Tìm được cả theo tên môn, ví dụ gõ "toán" ra mọi chuyên đề của Toán 7. */
                search: `${subject.name} ${topic.name}`.toLowerCase(),
            })),
        }));
}
