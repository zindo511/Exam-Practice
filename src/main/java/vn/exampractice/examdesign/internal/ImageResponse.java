package vn.exampractice.examdesign.internal;

import vn.exampractice.shared.storage.FileKey;

/**
 * Ảnh vừa tải lên.
 *
 * @param key gửi kèm khi lưu câu hỏi để gắn ảnh vào câu
 * @param url đường dẫn để hiện ảnh, không cần đăng nhập
 */
record ImageResponse(String key, String url) {

    static ImageResponse of(FileKey key) {
        return new ImageResponse(key.value(), QuestionResponse.imageUrl(key.value()));
    }
}
