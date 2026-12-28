import { useState, type ReactElement } from 'react';
import { Dropdown, type DropdownProps } from 'antd';
import { EditOutlined, KeyOutlined, LogoutOutlined, MailOutlined } from '@ant-design/icons';
import { initials } from '../../shared/initials';
import { useAppearance } from '../../shared/appearance/AppearanceProvider';
import { COLOR_MODE_LABELS, COLOR_MODES } from '../../shared/appearance/colorMode';
import { SEASON_CHOICES, SEASON_LABELS } from '../../shared/appearance/seasons';
import { useAuth } from './AuthContext';
import { ChangePasswordDialog } from './ChangePasswordDialog';
import { EditProfileDialog } from './EditProfileDialog';
import { LinkEmailDialog } from './LinkEmailDialog';
import styles from './AccountMenu.module.css';

export type AccountAction = 'profile' | 'email' | 'password';

export function AccountDialogs({
    active,
    onClose,
}: {
    active: AccountAction | null;
    onClose: () => void;
}) {
    if (active === 'profile') return <EditProfileDialog onClose={onClose} />;
    if (active === 'email') return <LinkEmailDialog onClose={onClose} />;
    if (active === 'password') return <ChangePasswordDialog onClose={onClose} />;
    return null;
}

interface AccountMenuProps {
    roleLabel: string;
    placement?: DropdownProps['placement'];
    openClassName?: string;
    onAction?: (action: AccountAction) => void;
    children: ReactElement;
}

export function AccountMenu({
    roleLabel,
    placement = 'bottomRight',
    openClassName,
    onAction,
    children,
}: AccountMenuProps) {
    const { user, logout } = useAuth();
    const { colorMode, setColorMode, seasonChoice, setSeasonChoice } = useAppearance();
    const [open, setOpen] = useState(false);
    const [internalAction, setInternalAction] = useState<AccountAction | null>(null);

    const hasEmail = Boolean(user?.email);

    function handleAction(action: AccountAction) {
        setOpen(false);
        if (onAction) {
            onAction(action);
        } else {
            setInternalAction(action);
        }
    }

    function handleLogout() {
        setOpen(false);
        logout();
    }

    return (
        <>
            <Dropdown
                trigger={['click']}
                placement={placement}
                open={open}
                onOpenChange={setOpen}
                openClassName={openClassName}
                popupRender={() => (
                    <div className={styles.panel} role="menu" aria-label="Menu tài khoản">
                        <div className={styles.profile}>
                            <div className={styles.identity}>
                                <span aria-hidden="true" className={styles.avatar}>
                                    {initials(user?.fullName)}
                                </span>
                                <div className={styles.identityText}>
                                    <div className={styles.nameRow}>
                                        <span className={styles.fullName}>{user?.fullName}</span>
                                        <span className={styles.roleTag}>{roleLabel}</span>
                                    </div>
                                    {user?.username && (
                                        <div className={styles.username}>@{user.username}</div>
                                    )}
                                </div>
                            </div>
                            <div
                                className={
                                    hasEmail
                                        ? styles.emailRow
                                        : `${styles.emailRow} ${styles.emailUnlinked}`
                                }
                            >
                                <MailOutlined aria-hidden="true" />
                                <span className={styles.emailText}>
                                    {user?.email ?? 'Chưa liên kết email'}
                                </span>
                            </div>
                        </div>

                        <div className={styles.group}>
                            <button
                                type="button"
                                role="menuitem"
                                className={styles.item}
                                onClick={() => handleAction('profile')}
                            >
                                <span aria-hidden="true" className={styles.itemIcon}>
                                    <EditOutlined />
                                </span>
                                <span className={styles.itemLabel}>Cập nhật họ tên</span>
                            </button>
                            <button
                                type="button"
                                role="menuitem"
                                className={styles.item}
                                onClick={() => handleAction('email')}
                            >
                                <span aria-hidden="true" className={styles.itemIcon}>
                                    <MailOutlined />
                                </span>
                                <span className={styles.itemLabel}>
                                    {hasEmail ? 'Đổi email' : 'Liên kết email'}
                                </span>
                                {!hasEmail && (
                                    <span className={styles.itemBadge}>Khuyên dùng</span>
                                )}
                            </button>
                            <button
                                type="button"
                                role="menuitem"
                                className={styles.item}
                                onClick={() => handleAction('password')}
                            >
                                <span aria-hidden="true" className={styles.itemIcon}>
                                    <KeyOutlined />
                                </span>
                                <span className={styles.itemLabel}>Đổi mật khẩu</span>
                            </button>
                        </div>

                        <div className={styles.divider} role="separator" />

                        <div className={styles.appearance}>
                            <ChoiceGroup
                                label="Chế độ màu"
                                values={COLOR_MODES}
                                labels={COLOR_MODE_LABELS}
                                chosen={colorMode}
                                onChoose={setColorMode}
                            />
                            <ChoiceGroup
                                label="Giao diện theo mùa"
                                values={SEASON_CHOICES}
                                labels={SEASON_LABELS}
                                chosen={seasonChoice}
                                onChoose={setSeasonChoice}
                            />
                        </div>

                        <div className={styles.divider} role="separator" />

                        <div className={styles.group}>
                            <button
                                type="button"
                                role="menuitem"
                                className={`${styles.item} ${styles.itemDanger}`}
                                onClick={handleLogout}
                            >
                                <span aria-hidden="true" className={styles.itemIcon}>
                                    <LogoutOutlined />
                                </span>
                                <span className={styles.itemLabel}>Đăng xuất</span>
                            </button>
                        </div>
                    </div>
                )}
            >
                {children}
            </Dropdown>
            {!onAction && (
                <AccountDialogs
                    active={internalAction}
                    onClose={() => setInternalAction(null)}
                />
            )}
        </>
    );
}

/** Một nhóm nút chọn một, có tên nhóm phía trên. */
function ChoiceGroup<T extends string>({ label, values, labels, chosen, onChoose }: {
    label: string;
    values: T[];
    labels: Record<T, string>;
    chosen: T;
    onChoose: (value: T) => void;
}) {
    return (
        <div role="group" aria-label={label}>
            <span aria-hidden="true" className={styles.choiceLabel}>{label}</span>
            <div className={styles.choices}>
                {values.map((value) => (
                    <button
                        key={value}
                        type="button"
                        role="menuitemradio"
                        aria-checked={value === chosen}
                        className={`${styles.choice} ${value === chosen ? styles.choiceChosen : ''}`}
                        onClick={() => onChoose(value)}
                    >
                        {labels[value]}
                    </button>
                ))}
            </div>
        </div>
    );
}
