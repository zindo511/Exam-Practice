import type { ReactNode } from 'react';
import type { Season } from './seasons';

const FIVE = [0, 72, 144, 216, 288];
const SIX = [0, 60, 120, 180, 240, 300];

const SHAPES: Record<Season, ReactNode> = {
    /* Hoa đào */
    spring: (
        <>
            {FIVE.map((angle) => (
                <ellipse key={angle} cx="12" cy="6.4" rx="3.7" ry="4.6" fill="#ee9dbb" transform={`rotate(${angle} 12 12)`} />
            ))}
            <circle cx="12" cy="12" r="2.3" fill="#c2487a" />
        </>
    ),
    /* Hoa phượng: cánh thuôn ở gốc, xòe ở đầu, một cánh vàng */
    summer: (
        <>
            {FIVE.map((angle) => (
                <path
                    key={angle}
                    d="M12 12 10.9 8C7.4 6.6 8.2 1.6 12 1.6S16.6 6.6 13.1 8Z"
                    fill={angle === 0 ? '#f2b84b' : '#e2542f'}
                    transform={`rotate(${angle} 12 12)`}
                />
            ))}
            <circle cx="12" cy="12" r="1.6" fill="#8f2a14" />
        </>
    ),
    /* Lá vàng */
    autumn: (
        <>
            <path d="M12 2C6.5 6 5 11 7.2 15.2 8.6 17.8 10.6 18.6 12 18.8c1.4-.2 3.4-1 4.8-3.6C19 11 17.5 6 12 2Z" fill="#dc8a2e" />
            <path d="M12 6v16M12 11l3-2.4M12 11 9 8.6M12 15.2l3.2-2.6M12 15.2l-3.2-2.6" fill="none" stroke="#9c5514" strokeWidth="1.2" strokeLinecap="round" />
        </>
    ),
    /* Bông tuyết */
    winter: (
        <g fill="none" stroke="#7f97d6" strokeWidth="1.7" strokeLinecap="round">
            {SIX.map((angle) => (
                <path key={angle} d="M12 12V2.5M12 6.2 9.6 4M12 6.2 14.4 4" transform={`rotate(${angle} 12 12)`} />
            ))}
        </g>
    ),
};

/** Họa tiết của mùa, chỉ để trang trí nên trình đọc màn hình bỏ qua. */
export function SeasonMotif({ season, size, className }: { season: Season; size: number; className?: string }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} className={className}>
            {SHAPES[season]}
        </svg>
    );
}
