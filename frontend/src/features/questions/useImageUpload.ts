import { useState, type ChangeEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { MAX_IMAGE_BYTES, uploadImage, type UploadedImage } from './api';

/** Dùng với `useIsMutating` để biết còn ảnh nào đang tải lên, ví dụ để khóa nút lưu cả lô. */
export const IMAGE_UPLOAD_KEY = ['question-image-upload'];

/** File ảnh đầu tiên trong clipboard (Ctrl+V) hoặc trong các file kéo thả vào. */
export function firstImage(files: FileList): File | undefined {
    return Array.from(files).find((file) => file.type.startsWith('image/'));
}

export type ImageUpload = {
    uploadFile: (file: File) => void;
    /** Gắn vào `onChange` của ô chọn file. */
    onPick: (event: ChangeEvent<HTMLInputElement>) => void;
    isPending: boolean;
    error: string | null;
};

/** Tải ảnh của câu lên ngay khi chọn file; lưu câu thì gửi kèm key (ADR-0023). */
export function useImageUpload(onUploaded: (image: UploadedImage) => void): ImageUpload {
    const [error, setError] = useState<string | null>(null);
    const upload = useMutation({
        mutationKey: IMAGE_UPLOAD_KEY,
        mutationFn: uploadImage,
        onSuccess: onUploaded,
        onError: (e) => setError(e.message),
    });

    /** Kiểm tra dung lượng trước để khỏi gửi file lớn; loại ảnh thì backend xét theo nội dung file. */
    function uploadFile(file: File): void {
        setError(null);
        if (file.size > MAX_IMAGE_BYTES) {
            setError('Ảnh tối đa 2 MB. Hãy giảm kích thước ảnh rồi thử lại.');
            return;
        }
        upload.mutate(file);
    }

    function onPick(event: ChangeEvent<HTMLInputElement>): void {
        const file = event.target.files?.[0];
        // Xóa giá trị để chọn lại đúng file vừa chọn vẫn chạy onChange.
        event.target.value = '';
        if (file !== undefined) {
            uploadFile(file);
        }
    }

    return { uploadFile, onPick, isPending: upload.isPending, error };
}
