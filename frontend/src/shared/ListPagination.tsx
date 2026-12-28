import { lazy, Suspense } from 'react';
import type { PaginationProps } from 'antd';
import type { PageResponse } from './page';

/** Phân trang của Ant Design kéo theo cả ô chọn, nên nằm trong chunk riêng. */
const Pagination = lazy(() => import('antd/es/pagination'));

type Props = Pick<PaginationProps, 'className' | 'align' | 'size' | 'showTotal'> & {
    data: PageResponse<unknown>;
    pageSize: number;
    /** Trang bắt đầu từ 0, như API. */
    onPageChange: (page: number) => void;
};

/** Phân trang dưới danh sách; chỉ có một trang thì không hiện và không tải. */
export function ListPagination({ data, pageSize, onPageChange, ...look }: Props) {
    if (data.totalElements <= pageSize) {
        return null;
    }
    return (
        <Suspense fallback={null}>
            <Pagination
                {...look}
                current={data.page + 1}
                pageSize={pageSize}
                total={data.totalElements}
                showSizeChanger={false}
                onChange={(next) => onPageChange(next - 1)}
            />
        </Suspense>
    );
}
