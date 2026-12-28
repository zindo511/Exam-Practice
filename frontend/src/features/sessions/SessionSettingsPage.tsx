import { useEffect, useState } from 'react';
import { Button, Checkbox, Flex, Select } from 'antd';
import { useDocumentTitle } from '../../shared/useDocumentTitle';
import { sameClasses } from '../classrooms/classroomOptions';
import { ClassroomSelect } from '../classrooms/ClassroomSelect';
import {
    changeClassrooms,
    changeMaxAttempts,
    changeProctored,
    changeResultVisibility,
    changeShuffle,
    type ResultVisibility,
    type Session,
} from './api';
import { PROCTORED_OPTIONS, VISIBILITY_OPTIONS } from './format';
import { MaxAttemptsInput } from './MaxAttemptsInput';
import { SessionGate } from './SessionGate';
import { SessionHeader } from './SessionHeader';
import { useSessionAction } from './useSessionAction';
import styles from './Sessions.module.css';

/** Select của Ant Design không nhận giá trị boolean nên dùng 'on' / 'off'. */
const PROCTORED_SELECT_OPTIONS = PROCTORED_OPTIONS.map((option) => ({
    value: option.value ? 'on' as const : 'off' as const,
    label: option.label,
}));

export function SessionSettingsPage() {
    return <SessionGate>{(session) => <SessionSettings session={session} />}</SessionGate>;
}

function SessionSettings({ session }: { session: Session }) {
    useDocumentTitle(`${session.title} – Cài đặt`);
    const action = useSessionAction(session);
    /** Bản nháp số lần làm bài; chỉ gửi khi bấm "Lưu", vì ô nhập số đổi theo từng phím. */
    const [maxAttempts, setMaxAttempts] = useState(session.maxAttempts);
    useEffect(() => setMaxAttempts(session.maxAttempts), [session.maxAttempts]);

    /** Bản nháp các lớp được giao; bấm "Lưu" mới gửi, để thêm bớt nhiều lớp trong một lần. */
    const assignedIds = session.classrooms.map((c) => c.id);
    const [classroomIds, setClassroomIds] = useState(assignedIds);
    const assignedKey = assignedIds.join();
    // Trang tự tải lại 10 giây một lần: chỉ đặt lại bản nháp khi danh sách trên server thật sự đổi.
    useEffect(() => setClassroomIds(assignedKey === '' ? [] : assignedKey.split(',').map(Number)), [assignedKey]);

    const active = session.status === 'SCHEDULED' || session.status === 'OPEN';
    const forClass = session.accessMode === 'CLASS';

    return (
        <Flex vertical gap={24}>
            <SessionHeader
                sessionId={session.id}
                title={session.title}
                status={session.status}
                current="settings"
                proctored={session.proctored}
            />
            <section className={styles.panel} aria-labelledby="settings-title">
                <h2 id="settings-title" className={styles.panelTitle}>Cài đặt</h2>
                {forClass && active && (
                    <div className={styles.field}>
                        <label htmlFor="classrooms" className={styles.label}>Lớp được giao</label>
                        <Flex gap={8} align="flex-start" className={styles.visibility}>
                            <ClassroomSelect
                                id="classrooms"
                                aria-describedby="classrooms-help"
                                className={styles.classrooms}
                                value={classroomIds}
                                assigned={session.classrooms}
                                disabled={action.isPending}
                                onChange={setClassroomIds}
                            />
                            {!sameClasses(classroomIds, assignedIds) && (
                                <Button
                                    type="primary"
                                    loading={action.isPending}
                                    disabled={classroomIds.length === 0}
                                    onClick={() => action.mutate({
                                        run: () => changeClassrooms(session.id, classroomIds),
                                        successMessage: 'Đã cập nhật lớp được giao',
                                    })}
                                >
                                    Lưu
                                </Button>
                            )}
                        </Flex>
                        <span id="classrooms-help" className={styles.help}>
                            Phải còn ít nhất một lớp. Bỏ một lớp thì học sinh đã vào kỳ thi vẫn giữ chỗ.
                        </span>
                    </div>
                )}
                <div className={styles.field}>
                    <label htmlFor="result-visibility" className={styles.label}>Học sinh được xem sau khi thi</label>
                    <Select<ResultVisibility>
                        id="result-visibility"
                        aria-describedby="result-visibility-help"
                        className={styles.visibility}
                        value={session.resultVisibility}
                        options={VISIBILITY_OPTIONS}
                        popupMatchSelectWidth={false}
                        disabled={action.isPending}
                        onChange={(value) => action.mutate({
                            run: () => changeResultVisibility(session.id, value),
                            successMessage: 'Đã cập nhật chế độ xem sau khi thi',
                        })}
                    />
                    <span id="result-visibility-help" className={styles.help}>
                        Đổi bất cứ lúc nào, ví dụ công bố điểm sau khi chấm xong.
                    </span>
                </div>
                <div className={styles.field}>
                    <label htmlFor="proctored" className={styles.label}>Giám sát</label>
                    <Select<'on' | 'off'>
                        id="proctored"
                        aria-describedby="proctored-help"
                        className={styles.visibility}
                        value={session.proctored ? 'on' : 'off'}
                        options={PROCTORED_SELECT_OPTIONS}
                        popupMatchSelectWidth={false}
                        disabled={action.isPending}
                        onChange={(value) => action.mutate({
                            run: () => changeProctored(session.id, value === 'on'),
                            successMessage: value === 'on' ? 'Đã bật giám sát' : 'Đã tắt giám sát',
                        })}
                    />
                    <span id="proctored-help" className={styles.help}>
                        Đổi được cả khi học sinh đang làm bài; màn của học sinh theo sau tối đa 15 giây.
                    </span>
                </div>
                <div className={styles.field}>
                    <label htmlFor="max-attempts" className={styles.label}>Số lần làm bài</label>
                    <Flex gap={8} align="center" className={styles.visibility}>
                        <MaxAttemptsInput
                            id="max-attempts"
                            aria-describedby="max-attempts-help"
                            value={maxAttempts}
                            disabled={action.isPending}
                            onChange={setMaxAttempts}
                        />
                        {maxAttempts !== session.maxAttempts && (
                            <Button
                                type="primary"
                                loading={action.isPending}
                                onClick={() => action.mutate({
                                    run: () => changeMaxAttempts(session.id, maxAttempts),
                                    successMessage: 'Đã cập nhật số lần làm bài',
                                })}
                            >
                                Lưu
                            </Button>
                        )}
                    </Flex>
                    <span id="max-attempts-help" className={styles.help}>
                        Học sinh làm lại được khi kỳ thi còn mở; điểm tính là lần cao nhất. Giảm số lần không xóa các lần đã làm.
                    </span>
                </div>
                <div className={styles.field}>
                    <span id="shuffle-label" className={styles.label}>Đảo đề</span>
                    <div role="group" aria-labelledby="shuffle-label" aria-describedby="shuffle-help" className={styles.shuffleGroup}>
                        <Checkbox
                            checked={session.shuffleQuestions}
                            disabled={action.isPending}
                            onChange={(event) => action.mutate({
                                run: () => changeShuffle(session.id, event.target.checked, session.shuffleOptions),
                                successMessage: event.target.checked ? 'Đã bật đảo câu hỏi' : 'Đã tắt đảo câu hỏi',
                            })}
                        >
                            Đảo thứ tự câu hỏi
                        </Checkbox>
                        <Checkbox
                            checked={session.shuffleOptions}
                            disabled={action.isPending}
                            onChange={(event) => action.mutate({
                                run: () => changeShuffle(session.id, session.shuffleQuestions, event.target.checked),
                                successMessage: event.target.checked ? 'Đã bật đảo đáp án trắc nghiệm' : 'Đã tắt đảo đáp án trắc nghiệm',
                            })}
                        >
                            Đảo thứ tự đáp án (chỉ áp dụng cho trắc nghiệm)
                        </Checkbox>
                    </div>
                    <span id="shuffle-help" className={styles.help}>
                        Áp dụng cho các lượt làm bài bắt đầu sau khi đổi; bài đang làm hoặc đã nộp giữ nguyên thứ tự ban đầu.
                    </span>
                </div>
            </section>
        </Flex>
    );
}
