import {
    createContext, useContext, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode,
} from 'react';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { createTheme } from '../../theme';
import { colorVars, darkColor, color, darkShadow, shadow } from '../../tokens';
import { isDark, loadColorMode, saveColorMode, systemDark, touchDevice, type ColorMode } from './colorMode';
import {
    loadSeasonChoice, paletteOf, resolveSeason, saveSeasonChoice, type Season, type SeasonChoice,
} from './seasons';

type Appearance = {
    colorMode: ColorMode;
    setColorMode: (mode: ColorMode) => void;
    seasonChoice: SeasonChoice;
    setSeasonChoice: (choice: SeasonChoice) => void;
    /** Mùa đang hiện; `null` khi tắt. */
    season: Season | null;
};

/** Không có AppearanceProvider bao ngoài (như test từng trang) thì là màu gốc. */
const AppearanceContext = createContext<Appearance>({
    colorMode: 'light',
    setColorMode: () => {},
    seasonChoice: 'off',
    setSeasonChoice: () => {},
    season: null,
});

/**
 * Chế độ sáng / tối và màu theo mùa. Đổi màu ở cả Ant Design lẫn biến CSS, để hai bên luôn cùng một bảng màu; CSS module
 * chỉ dùng biến nên không cần viết riêng cho chế độ tối.
 */
export function AppearanceProvider({ children }: { children: ReactNode }) {
    const [colorMode, setColorMode] = useState(loadColorMode);
    const [seasonChoice, setSeasonChoice] = useState(loadSeasonChoice);
    const dark = isDark(colorMode, useSyncExternalStore(systemDark.subscribe, systemDark.get));
    const season = resolveSeason(seasonChoice, new Date());
    const touch = useSyncExternalStore(touchDevice.subscribe, touchDevice.get);
    const theme = useMemo(() => createTheme(paletteOf(season, dark), dark, touch), [season, dark, touch]);

    useLayoutEffect(() => {
        const colors = { ...(dark ? darkColor : color), ...paletteOf(season, dark) };
        const root = document.documentElement;
        for (const [name, value] of Object.entries(colorVars(colors, dark ? darkShadow : shadow))) {
            root.style.setProperty(name, value);
        }
        // Thanh cuộn và ô nhập mặc định của trình duyệt cũng theo chế độ.
        root.style.colorScheme = dark ? 'dark' : 'light';
        // Màu thanh trình duyệt trên điện thoại.
        document.querySelector('meta[name="theme-color"]')
            ?.setAttribute('content', dark ? darkColor.surface : colors.primary);
    }, [season, dark]);

    const appearance = useMemo<Appearance>(() => ({
        colorMode,
        setColorMode: (mode) => {
            saveColorMode(mode);
            setColorMode(mode);
        },
        seasonChoice,
        setSeasonChoice: (choice) => {
            saveSeasonChoice(choice);
            setSeasonChoice(choice);
        },
        season,
    }), [colorMode, seasonChoice, season]);

    return (
        <AppearanceContext value={appearance}>
            <ConfigProvider theme={theme} locale={viVN}>{children}</ConfigProvider>
        </AppearanceContext>
    );
}

export function useAppearance(): Appearance {
    return useContext(AppearanceContext);
}
