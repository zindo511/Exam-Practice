import { useEffect, useEffectEvent, useState, type ComponentType } from 'react';
import { App, Spin } from 'antd';

type DialogProps = { onClose: () => void };

/**
 * Hộp thoại nằm trong chunk riêng, chỉ tải khi mở lần đầu, để trang không phải tải trước những thư viện chỉ hộp thoại
 * dùng (chọn ngày giờ, cây thư mục, KaTeX).
 *
 * Không dùng `lazy` của React: tải lỗi (mất mạng, vừa deploy bản mới) thì lỗi rơi vào ErrorPage, cả trang bị thay và
 * mất phần đang soạn. Ở đây chỉ báo lỗi rồi đóng hộp thoại; bấm mở lại là tải lại.
 */
export function lazyDialog<P extends DialogProps>(load: () => Promise<ComponentType<P>>) {
    let loaded: ComponentType<P> | null = null;

    async function fetchDialog(): Promise<ComponentType<P>> {
        loaded = await load();
        return loaded;
    }

    function LazyDialog(props: P) {
        const { message } = App.useApp();
        const [Dialog, setDialog] = useState(() => loaded);
        const onFailed = useEffectEvent(() => {
            message.error('Không tải được phần này. Hãy kiểm tra mạng; nếu vẫn lỗi thì lưu việc đang làm rồi tải lại trang.');
            props.onClose();
        });

        const missing = Dialog === null;
        useEffect(() => {
            if (!missing) {
                return undefined;
            }
            let active = true;
            fetchDialog().then(
                (component) => active && setDialog(() => component),
                () => active && onFailed(),
            );
            return () => {
                active = false;
            };
        }, [missing]);

        // Mạng nhanh thì hộp thoại hiện ngay, không nháy vòng xoay.
        return Dialog === null ? <Spin fullscreen delay={200} /> : <Dialog {...props} />;
    }

    /** Tải sẵn để lúc bấm mở được ngay; lỗi thì bỏ qua, lúc mở sẽ tải lại. */
    LazyDialog.preload = () => {
        fetchDialog().catch(() => undefined);
    };

    return LazyDialog;
}
