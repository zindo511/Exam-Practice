/**
 * Toàn màn hình khi làm bài. Trình duyệt chỉ cho vào toàn màn hình ngay trong lúc người dùng bấm, nên
 * {@link enterFullscreen} phải được gọi trực tiếp từ handler của nút. Trình duyệt không hỗ trợ (iPhone)
 * thì bỏ qua: không ép, không ghi vi phạm.
 */

export function fullscreenSupported(): boolean {
    return document.fullscreenEnabled === true;
}

export function isFullscreen(): boolean {
    return document.fullscreenElement !== null;
}

/** Bị từ chối thì thôi: màn chắn vẫn che đề và đã có sẵn hướng dẫn cho học sinh (FullscreenGate). */
export function enterFullscreen(): void {
    if (fullscreenSupported() && !isFullscreen()) {
        document.documentElement.requestFullscreen().catch(() => undefined);
    }
}

export function exitFullscreen(): void {
    if (isFullscreen()) {
        document.exitFullscreen().catch(() => undefined);
    }
}
