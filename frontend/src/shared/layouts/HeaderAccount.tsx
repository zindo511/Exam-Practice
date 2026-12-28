import { DownOutlined } from '@ant-design/icons';
import { AccountMenu } from '../../features/auth/AccountMenu';
import { useAuth } from '../../features/auth/AuthContext';
import { initials } from '../initials';
import styles from './layouts.module.css';

/** Nút tài khoản ở góc phải thanh đầu trang, dùng chung cho mọi vai trò; màn điện thoại chỉ còn ảnh đại diện. */
export function HeaderAccount({ roleLabel }: { roleLabel: string }) {
    const { user } = useAuth();
    return (
        <AccountMenu roleLabel={roleLabel} placement="bottomRight" openClassName={styles.triggerOpen}>
            <button type="button" className={styles.userTrigger} aria-label="Tài khoản">
                <span aria-hidden="true" className={styles.avatar}>{initials(user?.fullName)}</span>
                <span className={styles.userName}>{user?.fullName}</span>
                <DownOutlined aria-hidden="true" className={styles.userChevron} />
            </button>
        </AccountMenu>
    );
}
