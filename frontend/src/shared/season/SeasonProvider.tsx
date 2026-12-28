import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { createTheme } from '../../theme';
import {
    loadSeasonChoice, paletteOf, resolveSeason, saveSeasonChoice, type Season, type SeasonChoice,
} from './seasons';

type SeasonState = {
    choice: SeasonChoice;
    /** Mùa đang hiện; `null` khi tắt. */
    season: Season | null;
    setChoice: (choice: SeasonChoice) => void;
};

/** Không có SeasonProvider bao ngoài (như test từng trang) thì là màu gốc. */
const SeasonContext = createContext<SeasonState>({ choice: 'off', season: null, setChoice: () => {} });

/** Giao diện theo mùa: đổi màu chủ đạo ở cả Ant Design lẫn biến CSS, để hai bên luôn cùng một màu. */
export function SeasonProvider({ children }: { children: ReactNode }) {
    const [choice, setChoiceState] = useState(loadSeasonChoice);
    const season = resolveSeason(choice, new Date());
    const theme = useMemo(() => createTheme(paletteOf(season)), [season]);

    useLayoutEffect(() => {
        const palette = paletteOf(season);
        const style = document.documentElement.style;
        style.setProperty('--color-primary', palette.primary);
        style.setProperty('--color-primary-hover', palette.primaryHover);
        style.setProperty('--color-primary-soft', palette.primarySoft);
        style.setProperty('--color-primary-subtle', palette.primarySubtle);
        style.setProperty('--color-primary-border', palette.primaryBorder);
        style.setProperty('--color-focus-ring', palette.focusRing);
        // Màu thanh trình duyệt trên điện thoại.
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', palette.primary);
    }, [season]);

    const state = useMemo(() => ({
        choice,
        season,
        setChoice: (next: SeasonChoice) => {
            saveSeasonChoice(next);
            setChoiceState(next);
        },
    }), [choice, season]);

    return (
        <SeasonContext value={state}>
            <ConfigProvider theme={theme} locale={viVN}>{children}</ConfigProvider>
        </SeasonContext>
    );
}

export function useSeason(): SeasonState {
    return useContext(SeasonContext);
}
