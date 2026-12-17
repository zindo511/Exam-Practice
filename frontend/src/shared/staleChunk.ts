/**
 * Tải lại trang khi chunk JS/CSS của bản build cũ không còn trên server.
 *
 * Mỗi trang là một chunk riêng, tải lúc vào trang (router.tsx). Deploy bản mới thay toàn bộ /assets/, nên tab mở từ
 * trước lúc deploy vẫn giữ tên chunk cũ và gặp 404 khi chuyển sang trang chưa tải. Tải lại trang là lấy index.html
 * mới, trỏ tới chunk mới. Nếu vừa tải lại mà vẫn lỗi (server hỏng, mất mạng) thì không tải lại nữa, để hiện trang lỗi
 * thay vì tải lại mãi.
 *
 * Chỉ xử lý ở ErrorPage (lỗi `lazy` của route rơi vào đó), không dùng sự kiện `vite:preloadError`: sự kiện đó báo
 * trước khi router đổi URL, nên tải lại ở đó sẽ về trang cũ thay vì trang người dùng vừa bấm.
 */

const RELOADED_AT_KEY = 'stale-chunk-reloaded-at';

/** Trong khoảng này sau lần tự tải lại trước, lỗi tải chunk được coi là lỗi thật, không tải lại nữa. */
const RELOAD_GUARD_MS = 10_000;

/**
 * Lỗi do import() không tải được module. Trình duyệt không có kiểu lỗi riêng, chỉ khác nhau ở câu báo lỗi:
 * Chrome "Failed to fetch dynamically imported module", Firefox "error loading dynamically imported module",
 * Safari "Importing a module script failed". CSS đi kèm trang không tải được thì Vite báo "Unable to preload CSS".
 */
export function isChunkLoadError(error: unknown): boolean {
    return error instanceof Error
        && /dynamically imported module|importing a module script failed|unable to preload css/i.test(error.message);
}

/** Có nên tự tải lại không, biết lần tự tải lại trước (null nếu chưa có). */
export function shouldReload(lastReloadedAt: number | null, now: number): boolean {
    return lastReloadedAt === null || now - lastReloadedAt > RELOAD_GUARD_MS;
}

/** Tải lại trang để lấy bản mới; trả về false nếu vừa tải lại cách đây chưa lâu nên không tải nữa. */
export function reloadForNewVersion(): boolean {
    const now = Date.now();
    const stored = sessionStorage.getItem(RELOADED_AT_KEY);
    if (!shouldReload(stored === null ? null : Number(stored), now)) {
        return false;
    }
    sessionStorage.setItem(RELOADED_AT_KEY, String(now));
    window.location.reload();
    return true;
}
