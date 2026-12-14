import { createBrowserRouter, Navigate } from 'react-router';
import { AdminExamsPage } from './features/admin/AdminExamsPage';
import { AdminOverviewPage } from './features/admin/AdminOverviewPage';
import { AdminSessionsPage } from './features/admin/AdminSessionsPage';
import { AdminUsersPage } from './features/admin/AdminUsersPage';
import { AttemptPage } from './features/attempt/AttemptPage';
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage';
import { LoginPage } from './features/auth/LoginPage';
import { MonitorPage } from './features/monitor/MonitorPage';
import { JoinByLinkPage } from './features/my-sessions/JoinByLinkPage';
import { MySessionsPage } from './features/my-sessions/MySessionsPage';
import { WaitingRoomPage } from './features/my-sessions/WaitingRoomPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { RequireRole } from './features/auth/RequireRole';
import { ExamEditorPage } from './features/exams/ExamEditorPage';
import { ExamListPage } from './features/exams/ExamListPage';
import { QuestionListPage } from './features/questions/QuestionListPage';
import { SessionDetailPage } from './features/sessions/SessionDetailPage';
import { SessionListPage } from './features/sessions/SessionListPage';
import { SessionQuestionsPage } from './features/sessions/SessionQuestionsPage';
import { AdminLayout } from './shared/layouts/AdminLayout';
import { StudentLayout } from './shared/layouts/StudentLayout';
import { TeacherLayout } from './shared/layouts/TeacherLayout';
import { ErrorPage, HomeRedirect, NotFoundPage } from './shared/StatusPages';

export const router = createBrowserRouter([
    {
        // Lỗi không lường trước ở bất kỳ trang nào hiện trang lỗi thay vì màn trắng.
        errorElement: <ErrorPage />,
        children: [
            { path: '/', element: <HomeRedirect /> },
            { path: '/login', element: <LoginPage /> },
            { path: '/register', element: <RegisterPage /> },
            { path: '/forgot-password', element: <ForgotPasswordPage /> },
            {
                path: '/teacher',
                element: <RequireRole role="TEACHER" />,
                children: [
                    {
                        element: <TeacherLayout />,
                        children: [
                            { index: true, element: <Navigate to="sessions" replace /> },
                            { path: 'questions', element: <QuestionListPage /> },
                            { path: 'exams', element: <ExamListPage /> },
                            { path: 'exams/:examId', element: <ExamEditorPage /> },
                            { path: 'sessions', element: <SessionListPage /> },
                            { path: 'sessions/:sessionId', element: <SessionDetailPage /> },
                            { path: 'sessions/:sessionId/questions', element: <SessionQuestionsPage /> },
                            { path: 'sessions/:sessionId/monitor', element: <MonitorPage /> },
                        ],
                    },
                ],
            },
            {
                path: '/student',
                element: <RequireRole role="STUDENT" />,
                children: [
                    {
                        element: <StudentLayout />,
                        children: [
                            { index: true, element: <MySessionsPage /> },
                            { path: 'sessions/:sessionId', element: <WaitingRoomPage /> },
                        ],
                    },
                    // Màn làm bài có thanh trên riêng, nên nằm ngoài StudentLayout.
                    { path: 'attempts/:attemptId', element: <AttemptPage /> },
                ],
            },
            {
                // Quản trị (ADR-0030): đề thi và kỳ thi chỉ xem, không can thiệp.
                path: '/admin',
                element: <RequireRole role="ADMIN" />,
                children: [
                    {
                        element: <AdminLayout />,
                        children: [
                            { index: true, element: <Navigate to="overview" replace /> },
                            { path: 'overview', element: <AdminOverviewPage /> },
                            { path: 'users', element: <AdminUsersPage /> },
                            { path: 'exams', element: <AdminExamsPage /> },
                            { path: 'sessions', element: <AdminSessionsPage /> },
                        ],
                    },
                ],
            },
            {
                // Link tham gia giáo viên gửi; đường dẫn ngắn, không nằm dưới /student.
                path: '/join/:code',
                element: <RequireRole role="STUDENT" />,
                children: [
                    {
                        element: <StudentLayout />,
                        children: [{ index: true, element: <JoinByLinkPage /> }],
                    },
                ],
            },
            { path: '*', element: <NotFoundPage /> },
        ],
    },
]);
