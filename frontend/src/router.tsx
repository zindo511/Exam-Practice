import { createBrowserRouter, Navigate } from 'react-router';
import { LoginPage } from './features/auth/LoginPage';
import { RequireRole } from './features/auth/RequireRole';
import { AdminLayout } from './shared/layouts/AdminLayout';
import { StudentLayout } from './shared/layouts/StudentLayout';
import { TeacherLayout } from './shared/layouts/TeacherLayout';
import { ErrorPage, HomeRedirect, NotFoundPage } from './shared/StatusPages';

// Mỗi trang (trừ đăng nhập, layout và trang trạng thái: nhỏ, gần như lần nào cũng cần) nằm trong chunk JS riêng,
// chỉ tải khi người dùng vào trang đó. `import()` là điểm Vite cắt chunk; `lazy` của React Router tải chunk xong
// mới hiện trang, nên không cần <Suspense>, và lỗi tải chunk rơi vào errorElement như mọi lỗi khác.
export const router = createBrowserRouter([
    {
        // Lỗi không lường trước ở bất kỳ trang nào hiện trang lỗi thay vì màn trắng.
        errorElement: <ErrorPage />,
        children: [
            { path: '/', element: <HomeRedirect /> },
            { path: '/login', element: <LoginPage /> },
            {
                path: '/register',
                lazy: async () => ({ Component: (await import('./features/auth/RegisterPage')).RegisterPage }),
            },
            {
                path: '/forgot-password',
                lazy: async () => ({
                    Component: (await import('./features/auth/ForgotPasswordPage')).ForgotPasswordPage,
                }),
            },
            {
                path: '/teacher',
                element: <RequireRole role="TEACHER" />,
                children: [
                    {
                        element: <TeacherLayout />,
                        children: [
                            { index: true, element: <Navigate to="overview" replace /> },
                            {
                                path: 'overview',
                                lazy: async () => ({
                                    Component: (await import('./features/overview/TeacherOverviewPage')).TeacherOverviewPage,
                                }),
                            },
                            {
                                path: 'questions',
                                lazy: async () => ({
                                    Component: (await import('./features/questions/QuestionListPage')).QuestionListPage,
                                }),
                            },
                            {
                                path: 'exams',
                                lazy: async () => ({
                                    Component: (await import('./features/exams/ExamListPage')).ExamListPage,
                                }),
                            },
                            {
                                path: 'exams/:examId',
                                lazy: async () => ({
                                    Component: (await import('./features/exams/ExamEditorPage')).ExamEditorPage,
                                }),
                            },
                            {
                                path: 'classrooms',
                                lazy: async () => ({
                                    Component: (await import('./features/classrooms/ClassroomListPage'))
                                        .ClassroomListPage,
                                }),
                            },
                            {
                                path: 'classrooms/:classroomId',
                                lazy: async () => ({
                                    Component: (await import('./features/classrooms/ClassroomDetailPage'))
                                        .ClassroomDetailPage,
                                }),
                            },
                            {
                                path: 'sessions',
                                lazy: async () => ({
                                    Component: (await import('./features/sessions/SessionListPage')).SessionListPage,
                                }),
                            },
                            {
                                path: 'sessions/:sessionId',
                                lazy: async () => ({
                                    Component: (await import('./features/sessions/SessionDetailPage')).SessionDetailPage,
                                }),
                            },
                            {
                                path: 'sessions/:sessionId/settings',
                                lazy: async () => ({
                                    Component: (await import('./features/sessions/SessionSettingsPage'))
                                        .SessionSettingsPage,
                                }),
                            },
                            {
                                path: 'sessions/:sessionId/questions',
                                lazy: async () => ({
                                    Component: (await import('./features/sessions/SessionQuestionsPage'))
                                        .SessionQuestionsPage,
                                }),
                            },
                            {
                                path: 'sessions/:sessionId/attempts/:attemptId',
                                lazy: async () => ({
                                    Component: (await import('./features/sessions/AttemptReviewPage')).AttemptReviewPage,
                                }),
                            },
                            {
                                path: 'sessions/:sessionId/monitor',
                                lazy: async () => ({
                                    Component: (await import('./features/monitor/MonitorPage')).MonitorPage,
                                }),
                            },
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
                            {
                                index: true,
                                lazy: async () => ({
                                    Component: (await import('./features/my-sessions/MySessionsPage')).MySessionsPage,
                                }),
                            },
                            {
                                path: 'sessions/:sessionId',
                                lazy: async () => ({
                                    Component: (await import('./features/my-sessions/WaitingRoomPage')).WaitingRoomPage,
                                }),
                            },
                            {
                                path: 'classrooms/:classroomId',
                                lazy: async () => ({
                                    Component: (await import('./features/my-classrooms/MyClassroomPage'))
                                        .MyClassroomPage,
                                }),
                            },
                        ],
                    },
                    // Màn làm bài có thanh trên riêng, nên nằm ngoài StudentLayout.
                    {
                        path: 'attempts/:attemptId',
                        lazy: async () => ({
                            Component: (await import('./features/attempt/AttemptPage')).AttemptPage,
                        }),
                    },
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
                            {
                                path: 'overview',
                                lazy: async () => ({
                                    Component: (await import('./features/admin/AdminOverviewPage')).AdminOverviewPage,
                                }),
                            },
                            {
                                path: 'users',
                                lazy: async () => ({
                                    Component: (await import('./features/admin/AdminUsersPage')).AdminUsersPage,
                                }),
                            },
                            {
                                path: 'exams',
                                lazy: async () => ({
                                    Component: (await import('./features/admin/AdminExamsPage')).AdminExamsPage,
                                }),
                            },
                            {
                                path: 'sessions',
                                lazy: async () => ({
                                    Component: (await import('./features/admin/AdminSessionsPage')).AdminSessionsPage,
                                }),
                            },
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
                        children: [
                            {
                                index: true,
                                lazy: async () => ({
                                    Component: (await import('./features/my-sessions/JoinByLinkPage')).JoinByLinkPage,
                                }),
                            },
                        ],
                    },
                ],
            },
            {
                // Link vào lớp giáo viên gửi.
                path: '/join-class/:code',
                element: <RequireRole role="STUDENT" />,
                children: [
                    {
                        element: <StudentLayout />,
                        children: [
                            {
                                index: true,
                                lazy: async () => ({
                                    Component: (await import('./features/my-classrooms/JoinClassByLinkPage'))
                                        .JoinClassByLinkPage,
                                }),
                            },
                        ],
                    },
                ],
            },
            { path: '*', element: <NotFoundPage /> },
        ],
    },
]);
