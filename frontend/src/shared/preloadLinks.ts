import { matchRoutes, type RouteObject } from 'react-router';

/** Chuột phải dừng trên link ngần này mới tải, để lướt ngang qua menu không kéo về cả loạt trang. */
const HOVER_MS = 80;

/** Tải sẵn chunk của trang mà đường dẫn trỏ tới; lỗi thì bỏ qua, lúc bấm vào router tải lại và tự xử lý. */
function preloadPage(routes: RouteObject[], pathname: string): void {
    for (const { route } of matchRoutes(routes, pathname) ?? []) {
        // Router bỏ `lazy` của route đã tải, nên trang đã vào rồi thì không làm gì.
        if (typeof route.lazy === 'function') {
            route.lazy().catch(() => undefined);
        }
    }
}

/**
 * Rê chuột, chạm hoặc focus vào một link trong trang thì tải sẵn code của trang đích, để bấm là vào ngay. Nghe ở
 * `document` nên mọi link (menu, thẻ kỳ thi, thẻ lớp…) đều có, không phải gắn từng chỗ. Trả về hàm ngừng nghe.
 */
export function preloadLinks(routes: RouteObject[]): () => void {
    let timer: number | undefined;

    function onIntent(event: Event): void {
        window.clearTimeout(timer);
        const link = event.target instanceof Element ? event.target.closest('a') : null;
        if (link !== null && link.origin === window.location.origin) {
            timer = window.setTimeout(() => preloadPage(routes, link.pathname), HOVER_MS);
        }
    }

    document.addEventListener('pointerover', onIntent, { passive: true });
    document.addEventListener('focusin', onIntent);
    return () => {
        window.clearTimeout(timer);
        document.removeEventListener('pointerover', onIntent);
        document.removeEventListener('focusin', onIntent);
    };
}
