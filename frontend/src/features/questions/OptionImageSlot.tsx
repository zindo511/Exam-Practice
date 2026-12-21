import { useRef, type DragEvent } from 'react';
import { Button, Tooltip } from 'antd';
import { LoadingOutlined, PictureOutlined } from '@ant-design/icons';
import { IMAGE_ACCEPT, type UploadedImage } from './api';
import styles from './QuestionFormDialog.module.css';
import { firstImage, useImageUpload } from './useImageUpload';

type Props = {
    /** "lựa chọn A", "ý b": dùng trong nhãn cho trình đọc màn hình. */
    label: string;
    image: UploadedImage | null;
    onChange: (image: UploadedImage | null) => void;
};

/**
 * Hình của một lựa chọn hay một ý (ADR-0036), đặt trong dòng lựa chọn: nút chọn hình nằm cùng hàng với ô chữ, hình đã
 * chọn xuống hàng dưới (CSS `order` trong dòng `flex-wrap`). Ảnh tải lên ngay khi chọn, lưu câu thì gửi kèm key.
 */
export function OptionImageSlot({ label, image, onChange }: Props) {
    const fileRef = useRef<HTMLInputElement>(null);
    const upload = useImageUpload(onChange);

    function onDrop(event: DragEvent<HTMLElement>): void {
        event.preventDefault();
        const file = firstImage(event.dataTransfer.files);
        if (file !== undefined && !upload.isPending) {
            upload.uploadFile(file);
        }
    }

    const input = (
        <input
            ref={fileRef}
            type="file"
            accept={IMAGE_ACCEPT}
            // Không dùng `hidden`: Form của Ant Design đặt lại `display: block` cho ô chọn file nằm trong form.
            style={{ display: 'none' }}
            onChange={upload.onPick}
        />
    );

    const button = image === null && (
        <Tooltip title="Thêm hình cho dòng này: bấm để chọn, hoặc kéo thả ảnh vào đây">
            <Button
                type="text"
                size="small"
                icon={upload.isPending ? <LoadingOutlined /> : <PictureOutlined />}
                className={styles.optionImageButton}
                aria-label={`Thêm hình cho ${label}`}
                disabled={upload.isPending}
                onClick={() => fileRef.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={onDrop}
            />
        </Tooltip>
    );

    const preview = (image !== null || upload.error !== null) && (
        <div className={styles.optionImage}>
            {image !== null && (
                <>
                    <img src={image.url} alt={`Hình của ${label}`} />
                    <div className={styles.optionImageActions}>
                        <Button size="small" loading={upload.isPending} onClick={() => fileRef.current?.click()}>
                            Đổi hình
                        </Button>
                        <Button size="small" danger disabled={upload.isPending} onClick={() => onChange(null)}>
                            Bỏ hình
                        </Button>
                    </div>
                </>
            )}
            {upload.error !== null && <span role="alert" className={styles.optionImageError}>{upload.error}</span>}
        </div>
    );

    return <>{input}{button}{preview}</>;
}
