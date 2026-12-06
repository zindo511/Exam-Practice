import { Button } from 'antd';
import { CalendarOutlined, FileTextOutlined, ProfileOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { CREATE_PARAM } from '../../shared/useCreateFromUrl';
import { countQuestions } from '../questions/api';
import styles from './GettingStarted.module.css';

const STEPS = [
    {
        icon: <ProfileOutlined />,
        title: 'Thêm câu hỏi',
        description: 'Soạn từng câu, hoặc dán cả một đề có sẵn để nhập nhiều câu cùng lúc.',
        action: 'Thêm câu hỏi',
        to: `/teacher/questions?${CREATE_PARAM}=1`,
    },
    {
        icon: <FileTextOutlined />,
        title: 'Tạo đề',
        description: 'Chọn câu từ ngân hàng ghép thành đề, đặt thời gian làm bài.',
        action: 'Tạo đề',
        to: `/teacher/exams?${CREATE_PARAM}=1`,
    },
    {
        icon: <CalendarOutlined />,
        title: 'Mở kỳ thi',
        description: 'Chọn đề, đặt giờ mở và giờ đóng; học sinh nhập mã để vào thi.',
        action: 'Tạo kỳ thi',
        to: `/teacher/sessions?${CREATE_PARAM}=1`,
    },
];

/** Khóa query số câu hỏi; bắt đầu bằng `questions` để mọi lần thêm, xóa câu đều làm mới nó. */
export const QUESTION_COUNT_KEY = ['questions', 'count'];

/** Giáo viên chưa có câu hỏi nào: là giáo viên mới, nên hiện màn bắt đầu. `false` khi chưa tải xong. */
export function useIsNewTeacher(): boolean {
    const count = useQuery({ queryKey: QUESTION_COUNT_KEY, queryFn: countQuestions });
    return count.data === 0;
}

/**
 * Màn bắt đầu cho giáo viên mới: ba bước để có kỳ thi đầu tiên, mỗi bước một nút đi thẳng tới hộp thoại tạo
 * mới của trang đó. Chỉ hiện khi giáo viên chưa có câu hỏi nào ({@link useIsNewTeacher}).
 */
export function GettingStarted() {
    const navigate = useNavigate();
    return (
        <section className={styles.panel} aria-labelledby="getting-started-title">
            <div>
                <h2 id="getting-started-title" className={styles.title}>Bắt đầu với Exam Practice</h2>
                <p className={styles.lead}>Ba bước để tổ chức kỳ thi đầu tiên cho lớp của bạn.</p>
            </div>
            <ol className={styles.steps}>
                {STEPS.map((step, index) => (
                    <li key={step.title} className={styles.step}>
                        <span className={styles.number} aria-hidden="true">{index + 1}</span>
                        <span className={styles.icon} aria-hidden="true">{step.icon}</span>
                        <h3 className={styles.stepTitle}>{step.title}</h3>
                        <p className={styles.description}>{step.description}</p>
                        <Button
                            className={styles.action}
                            type={index === 0 ? 'primary' : 'default'}
                            onClick={() => navigate(step.to)}
                        >
                            {step.action}
                        </Button>
                    </li>
                ))}
            </ol>
        </section>
    );
}
