import { useEffect, useState } from 'react';
import { Button, Typography } from 'antd';
import { AppstoreOutlined, BookOutlined, DownOutlined, PlusOutlined, QuestionCircleOutlined, TagOutlined } from '@ant-design/icons';
import type { Subject } from './api';
import { subjectQuestionCount } from './subjects';
import styles from '../../shared/sideNav.module.css';

/** Phần ngân hàng đang xem: mọi câu, một môn, một chuyên đề, hoặc câu chưa phân loại. */
export type BankScope =
    | { kind: 'all' }
    | { kind: 'subject'; id: number }
    | { kind: 'topic'; id: number }
    | { kind: 'unclassified' };

type Props = {
    subjects: Subject[];
    scope: BankScope;
    onSelect: (scope: BankScope) => void;
    onCreateSubject: () => void;
};

/**
 * Cây môn › chuyên đề bên trái trang Ngân hàng câu hỏi (ADR-0035), cùng kiểu với cây thư mục đề. Số bên phải là số câu
 * chưa lưu trữ; môn cộng các chuyên đề của nó.
 */
export function SubjectNav({ subjects, scope, onSelect, onCreateSubject }: Props) {
    const [expanded, setExpanded] = useState<Set<number>>(new Set());

    // Đang xem một chuyên đề thì mở sẵn môn chứa nó.
    useEffect(() => {
        if (scope.kind !== 'topic') {
            return;
        }
        const parent = subjects.find((subject) => subject.topics.some((topic) => topic.id === scope.id));
        if (parent !== undefined) {
            setExpanded((current) => new Set([...current, parent.id]));
        }
    }, [subjects, scope]);

    function toggle(id: number) {
        setExpanded((current) => {
            const next = new Set(current);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    }

    function flatButton(target: BankScope, icon: React.ReactNode, label: string) {
        const active = scope.kind === target.kind;
        return (
            <button
                type="button"
                className={active ? styles.allFoldersActive : styles.allFolders}
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelect(target)}
            >
                <span aria-hidden="true" className={styles.treeIcon}>{icon}</span>
                {label}
            </button>
        );
    }

    return (
        <nav aria-label="Môn và chuyên đề" className={styles.nav}>
            <div className={styles.navHeader}>
                <span className={styles.navTitle}>Môn › Chuyên đề</span>
                <Button
                    type="text"
                    size="small"
                    icon={<PlusOutlined />}
                    aria-label="Thêm môn"
                    title="Thêm môn"
                    onClick={onCreateSubject}
                />
            </div>
            {flatButton({ kind: 'all' }, <AppstoreOutlined />, 'Tất cả câu hỏi')}
            {subjects.length > 0 && (
                <ul className={styles.treeRoot}>
                    {subjects.map((subject) => {
                        const hasTopics = subject.topics.length > 0;
                        const open = hasTopics && expanded.has(subject.id);
                        const active = scope.kind === 'subject' && scope.id === subject.id;
                        return (
                            <li key={subject.id}>
                                <div className={active ? styles.treeRowActive : styles.treeRow}>
                                    <button
                                        type="button"
                                        className={styles.treeItem}
                                        aria-current={active ? 'page' : undefined}
                                        onClick={() => {
                                            onSelect({ kind: 'subject', id: subject.id });
                                            if (hasTopics) {
                                                setExpanded((current) => new Set([...current, subject.id]));
                                            }
                                        }}
                                    >
                                        <span aria-hidden="true" className={styles.treeIcon}><BookOutlined /></span>
                                        <Typography.Text className={styles.nodeName} ellipsis={{ tooltip: subject.name }}>
                                            {subject.name}
                                        </Typography.Text>
                                        <span className={styles.nodeCount}>{subjectQuestionCount(subject)}</span>
                                    </button>
                                    {hasTopics && (
                                        <button
                                            type="button"
                                            className={open ? styles.treeToggleOpen : styles.treeToggle}
                                            aria-expanded={open}
                                            aria-label={`${open ? 'Thu gọn' : 'Mở'} môn ${subject.name}`}
                                            onClick={() => toggle(subject.id)}
                                        >
                                            <DownOutlined aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                                {open && (
                                    <ul className={styles.treeChildren}>
                                        {subject.topics.map((topic) => {
                                            const topicActive = scope.kind === 'topic' && scope.id === topic.id;
                                            return (
                                                <li key={topic.id}>
                                                    <div className={topicActive ? styles.treeRowActive : styles.treeRow}>
                                                        <button
                                                            type="button"
                                                            className={styles.treeItem}
                                                            aria-current={topicActive ? 'page' : undefined}
                                                            onClick={() => onSelect({ kind: 'topic', id: topic.id })}
                                                        >
                                                            <span aria-hidden="true" className={styles.treeIcon}><TagOutlined /></span>
                                                            <Typography.Text className={styles.nodeName} ellipsis={{ tooltip: topic.name }}>
                                                                {topic.name}
                                                            </Typography.Text>
                                                            <span className={styles.nodeCount}>{topic.questionCount}</span>
                                                        </button>
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
            {flatButton({ kind: 'unclassified' }, <QuestionCircleOutlined />, 'Chưa phân loại')}
        </nav>
    );
}
