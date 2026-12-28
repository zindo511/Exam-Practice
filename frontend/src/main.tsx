import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from 'antd';
import { RouterProvider } from 'react-router/dom';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/source-serif-4/600.css';
import '@fontsource/source-serif-4/700.css';
import './global.css';
import './shared/transitions.css';
import { AuthProvider } from './features/auth/AuthContext';
import { router } from './router';
import { ApiError } from './shared/http';
import { AppearanceProvider } from './shared/appearance/AppearanceProvider';
import { preloadLinks } from './shared/preloadLinks';

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            // Lỗi 4xx gọi lại cũng vậy; lỗi mạng và lỗi server thì thử lại 2 lần.
            retry: (failures, error) =>
                !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failures < 2,
        },
    },
});

preloadLinks(router.routes);

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <AppearanceProvider>
            <App>
                <QueryClientProvider client={queryClient}>
                    <AuthProvider>
                        <RouterProvider router={router} />
                    </AuthProvider>
                </QueryClientProvider>
            </App>
        </AppearanceProvider>
    </StrictMode>,
);
