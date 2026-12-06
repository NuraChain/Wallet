import { useId } from 'react';
import type { ReactNode } from 'react';

const artSize = 'h-56 max-h-[56%] w-auto max-w-full sm:h-64 md:h-72',
    // The theme's own colours, read where the art is drawn, so both themes paint it without a copy of their own.
    accent = { stopColor: 'var(--color-txt-accent)' },
    primary = { stopColor: 'var(--color-btn-primary)' },
    deep = { stopColor: 'var(--color-btn-primary-active)' },
    light = { stopColor: 'var(--color-txt-on-primary)' },
    // The accent darkens on a light page, so a lit face and a glow take the logo's cyan and a cast shadow takes black: neither changes with the theme.
    cyan = { stopColor: 'var(--color-logo-ink)' },
    black = { stopColor: 'var(--color-tint-dark)' },
    ink = 'var(--color-txt-on-primary)',
    // A gradient's id is looked up across the whole document, and two slides are on screen at once while they swap.
    useArtId = () => `art${useId().replaceAll(/[^\w-]/gu, '')}`,
    round = (value: number) => Math.round(value * 10) / 10;

/** What every scene is painted with: the logo's cyan-to-blue, a darker side for depth, a glow behind, and the light that falls from the upper left. */
function ArtDefs({ id, children }: { id: string; children?: ReactNode }) {
    return (
        <defs>
            <radialGradient id={`${id}-halo`}>
                <stop offset='0' stopOpacity='0.3' style={primary} />
                <stop offset='0.6' stopOpacity='0.08' style={cyan} />
                <stop offset='1' stopOpacity='0' style={cyan} />
            </radialGradient>

            <linearGradient id={`${id}-fill`} x1='0' y1='0' x2='1' y2='1'>
                <stop offset='0' style={cyan} />
                <stop offset='0.75' style={primary} />
                <stop offset='1' style={deep} />
            </linearGradient>

            <linearGradient id={`${id}-side`} x1='0' y1='0' x2='0' y2='1'>
                <stop offset='0' style={primary} />
                <stop offset='1' style={deep} />
            </linearGradient>

            <radialGradient id={`${id}-sheen`} cx='0.3' cy='0.25' r='0.6'>
                <stop offset='0' stopOpacity='0.6' style={light} />
                <stop offset='1' stopOpacity='0' style={light} />
            </radialGradient>

            <radialGradient id={`${id}-shade`} cx='0.36' cy='0.3' r='0.8'>
                <stop offset='0.5' stopOpacity='0' style={deep} />
                <stop offset='0.9' stopOpacity='0.55' style={deep} />
                <stop offset='1' stopOpacity='0.25' style={black} />
            </radialGradient>

            <linearGradient id={`${id}-rim`} x1='0' y1='0' x2='1' y2='1'>
                <stop offset='0' stopOpacity='0.9' style={light} />
                <stop offset='0.55' stopOpacity='0' style={light} />
            </linearGradient>

            <radialGradient id={`${id}-glow`}>
                <stop offset='0' stopOpacity='0.6' style={cyan} />
                <stop offset='1' stopOpacity='0' style={cyan} />
            </radialGradient>

            <radialGradient id={`${id}-shadow`}>
                <stop offset='0' stopOpacity='0.32' style={black} />
                <stop offset='1' stopOpacity='0' style={black} />
            </radialGradient>

            <linearGradient id={`${id}-gloss`} x1='0' y1='0' x2='0' y2='1'>
                <stop offset='0' stopOpacity='0.12' style={light} />
                <stop offset='0.6' stopOpacity='0' style={light} />
            </linearGradient>

            {children}
        </defs>
    );
}

const dust = [
    [190, 133, 1.2],
    [70, 180, 0.9],
    [10, 67, 1.3],
    [79, 23, 0.9],
    [180, 44, 1.1],
    [133, 191, 1],
    [43, 157, 0.8]
];

function Backdrop({ id }: { id: string }) {
    return (
        <>
            <circle cx='100' cy='100' r='98' fill={`url(#${id}-halo)`} />

            <circle cx='100' cy='100' r='88' strokeWidth='1' className='stroke-btn-primary/15' />

            <circle cx='100' cy='100' r='72' strokeWidth='1' strokeDasharray='2 6' strokeLinecap='round' className='stroke-btn-primary/25' />

            {dust.map(([x, y, r]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={r} className='fill-txt-accent/50' />
            ))}
        </>
    );
}

function Sparkle({ id, x, y, size }: { id: string; x: number; y: number; size: number }) {
    const s = size,
        waist = s * 0.14;

    return (
        <>
            <circle cx={x} cy={y} r={s * 1.7} fill={`url(#${id}-glow)`} />

            <path
                d={`M${x} ${y - s} Q${x + waist} ${y - waist} ${x + s} ${y} Q${x + waist} ${y + waist} ${x} ${y + s} Q${x - waist} ${y + waist} ${x - s} ${y} Q${x - waist} ${y - waist} ${x} ${y - s} Z`}
                className='fill-txt-accent'
            />
        </>
    );
}

/** A point of light on a line: a node too small to be drawn as a ball. `lit` is for one on a painted surface, where the accent would not show. */
function Spark({ id, x, y, r, lit }: { id: string; x: number; y: number; r: number; lit?: boolean }) {
    return (
        <>
            <circle cx={x} cy={y} r={r * 3} fill={`url(#${id}-glow)`} />

            <circle cx={x} cy={y} r={r} className={lit ? 'fill-txt-on-primary' : 'fill-txt-accent'} />
        </>
    );
}

/** A lit sphere. Its children are painted on the surface, under the shading. */
function Ball({ id, x, y, r, children }: { id: string; x: number; y: number; r: number; children?: ReactNode }) {
    return (
        <>
            <circle cx={x} cy={y} r={r} fill={`url(#${id}-fill)`} />

            {children}

            <circle cx={x} cy={y} r={r} fill={`url(#${id}-shade)`} />

            <circle cx={x} cy={y} r={r} fill={`url(#${id}-sheen)`} />

            <circle cx={x} cy={y} r={r - 0.5} strokeWidth='1' stroke={`url(#${id}-rim)`} />
        </>
    );
}

function Tile({ id, x, y, children }: { id: string; x: number; y: number; children: ReactNode }) {
    return (
        <g transform={`translate(${x - 15} ${y - 15})`}>
            <ellipse cx='15' cy='34' rx='15' ry='4.5' fill={`url(#${id}-shadow)`} />

            <rect y='2.5' width='30' height='30' rx='9.5' className='fill-line' />

            <rect width='30' height='30' rx='9.5' strokeWidth='1' className='fill-base-2 stroke-line' />

            <rect x='0.5' y='0.5' width='29' height='29' rx='9' strokeWidth='1' stroke={`url(#${id}-rim)`} strokeOpacity='0.45' fill={`url(#${id}-gloss)`} />

            {children}
        </g>
    );
}

// The globe's grid as seen from a little above the equator. Only the near half of each circle is drawn, so the lines lie on a ball and not through it.
const graticule = (() => {
        const radius = 44,
            tilt = (22 * Math.PI) / 180,
            meridians = [0, 30, 60, 90, 120, 150].map((degrees) => {
                const longitude = (degrees * Math.PI) / 180,
                    turn = Math.atan2(Math.sin(longitude) * Math.sin(tilt), Math.cos(longitude)),
                    x = radius * Math.sin(turn),
                    y = radius * Math.cos(turn);

                return `M${round(100 + x)} ${round(100 - y)} A${round(radius * Math.sin(longitude) * Math.cos(tilt))} ${radius} ${round((turn * 180) / Math.PI)} 0 0 ${round(100 - x)} ${round(100 + y)}`;
            }),
            parallels = [-60, -30, 0, 30, 60].map((degrees) => {
                const latitude = (degrees * Math.PI) / 180,
                    rx = radius * Math.cos(latitude),
                    ry = rx * Math.sin(tilt),
                    // Where the circle goes over the edge of the ball, as the sine of its angle round the ellipse.
                    edge = -Math.tan(latitude) * Math.tan(tilt),
                    reach = rx * Math.sqrt(1 - edge * edge),
                    y = round(100 - radius * Math.sin(latitude) * Math.cos(tilt) + ry * edge);

                return `M${round(100 - reach)} ${y} A${round(rx)} ${round(ry)} 0 ${edge < 0 ? 1 : 0} 0 ${round(100 + reach)} ${y}`;
            });

        return [...meridians, ...parallels].join(' ');
    })(),
    orbit = { far: 'M20 100 A80 28 0 0 1 180 100', near: 'M20 100 A80 28 0 0 0 180 100', turn: 'rotate(-20 100 100)' };

export function IntroArtConnect() {
    const id = useArtId();

    return (
        <svg fill='none' viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg' className={artSize}>
            <ArtDefs id={id}>
                <radialGradient id={`${id}-air`}>
                    <stop offset='0.78' stopOpacity='0.35' style={cyan} />
                    <stop offset='1' stopOpacity='0' style={cyan} />
                </radialGradient>

                <linearGradient id={`${id}-orbit`} x1='0' y1='0' x2='1' y2='0'>
                    <stop offset='0' stopOpacity='0.6' style={accent} />
                    <stop offset='0.25' style={accent} />
                    <stop offset='0.4' style={accent} />
                    <stop offset='0.52' style={light} />
                    <stop offset='0.64' style={accent} />
                    <stop offset='1' stopOpacity='0.6' style={accent} />
                </linearGradient>

                <clipPath id={`${id}-globe`}>
                    <circle cx='100' cy='100' r='44' />
                </clipPath>
            </ArtDefs>

            <Backdrop id={id} />

            <ellipse cx='100' cy='166' rx='40' ry='6' fill={`url(#${id}-shadow)`} />

            <circle cx='100' cy='100' r='56' fill={`url(#${id}-air)`} />

            <path d={orbit.far} transform={orbit.turn} strokeWidth='1.5' strokeDasharray='3 5' strokeLinecap='round' className='stroke-txt-accent/50' />

            <Spark id={id} x={54} y={91} r={1.8} />

            <Ball id={id} x={100} y={100} r={44}>
                <g clipPath={`url(#${id}-globe)`}>
                    <g fill={ink} fillOpacity='0.22'>
                        <path d='M64 72 C66 64 78 59 90 60 C97 61 103 64 101 69 C99 73 94 72 92 76 C90 80 94 83 91 87 C89 90 85 88 84 92 C83 96 86 99 83 100 C79 100 77 95 75 91 C73 87 69 85 66 81 C63 78 63 75 64 72 Z' />
                        <path d='M85 103 C89 99 97 100 101 104 C105 108 102 113 100 118 C98 123 96 130 92 133 C89 135 88 130 88 125 C88 119 84 116 83 111 C82 107 83 105 85 103 Z' />
                        <path d='M115 84 C119 80 127 80 131 83 C135 86 136 91 139 95 C141 98 137 101 135 105 C133 110 131 116 127 119 C124 121 122 117 122 112 C122 107 119 104 116 101 C112 97 112 88 115 84 Z' />
                        <path d='M111 68 C114 63 123 62 127 65 C130 68 127 72 123 73 C120 74 119 77 115 76 C111 75 109 71 111 68 Z' />
                    </g>

                    <path d={graticule} stroke={ink} strokeOpacity='0.3' strokeWidth='1' />

                    <path
                        d='M80 76 Q104 60 127 88 Q118 112 93 113'
                        stroke={ink}
                        strokeOpacity='0.75'
                        strokeWidth='1'
                        strokeDasharray='1 3'
                        strokeLinecap='round'
                    />

                    <path d={orbit.near} transform={`translate(0 4) ${orbit.turn}`} strokeWidth='3' className='stroke-btn-primary-active/45' />
                </g>
            </Ball>

            <Spark id={id} x={80} y={76} r={1.8} lit />

            <Spark id={id} x={127} y={88} r={1.8} lit />

            <Spark id={id} x={93} y={113} r={1.8} lit />

            <path d={orbit.near} transform={orbit.turn} strokeWidth='6' strokeLinecap='round' className='stroke-txt-accent/15' />

            <path d={orbit.near} transform={orbit.turn} strokeWidth='2' strokeLinecap='round' stroke={`url(#${id}-orbit)`} />

            <Spark id={id} x={71} y={136.5} r={2.4} />

            <Tile id={id} x={27} y={128}>
                <circle cx='15' cy='16.4' r='8' fill={`url(#${id}-side)`} />

                <circle cx='15' cy='15' r='8' fill={`url(#${id}-fill)`} />

                <circle cx='15' cy='15' r='8' fill={`url(#${id}-sheen)`} />

                <circle cx='15' cy='15' r='5.6' strokeWidth='0.9' stroke={ink} strokeOpacity='0.5' />

                <path d='M15 11 L17.8 15 L15 19 L12.2 15 Z' fill={ink} />
            </Tile>

            <Tile id={id} x={173} y={69}>
                <g fill={`url(#${id}-fill)`}>
                    <rect x='6.8' y='17.5' width='3.2' height='5' rx='1.6' />
                    <rect x='11.2' y='14.5' width='3.2' height='8' rx='1.6' />
                    <rect x='15.6' y='11.5' width='3.2' height='11' rx='1.6' />
                    <rect x='20' y='8' width='3.2' height='14.5' rx='1.6' />
                </g>
            </Tile>

            <Tile id={id} x={104} y={152}>
                <path d='M9 12 H21 L17.5 8.5' strokeWidth='2.2' strokeLinecap='round' strokeLinejoin='round' className='stroke-btn-primary' />

                <path d='M21 18 H9 L12.5 21.5' strokeWidth='2.2' strokeLinecap='round' strokeLinejoin='round' className='stroke-txt-accent' />
            </Tile>

            <Sparkle id={id} x={160} y={140} size={5} />

            <Sparkle id={id} x={46} y={52} size={6} />

            <Sparkle id={id} x={150} y={34} size={3.5} />
        </svg>
    );
}

// Round the ring clockwise from twelve o'clock, as on a clock face.
const ringOf = (radius: number, offset: number) =>
        Array.from({ length: 6 }, (_, index) => {
            const angle = -Math.PI / 2 + offset + (index * Math.PI) / 3;

            return { index, x: round(100 + Math.cos(angle) * radius), y: round(100 + Math.sin(angle) * radius) };
        }),
    // The peers sit on the backdrop's dashed ring and the far nodes on its outer one, so the rings read as part of the network.
    peers = ringOf(72, 0),
    relays = ringOf(72 * Math.cos(Math.PI / 6), Math.PI / 6),
    outposts = ringOf(88, Math.PI / 6),
    line = (points: { x: number; y: number }[]) => points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`).join(' '),
    mesh = `${line(peers)} Z`,
    web = `${line(peers.flatMap((peer, index) => [peer, outposts[index]]))} Z`,
    spokes = peers.map((peer) => `M100 100 L${peer.x} ${peer.y}`).join(' ');

export function IntroArtDecentralized() {
    const id = useArtId();

    return (
        <svg fill='none' viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg' className={artSize}>
            <ArtDefs id={id} />

            <Backdrop id={id} />

            <path d={web} strokeWidth='0.8' strokeLinejoin='round' className='stroke-txt-accent/25' />

            <path d={mesh} strokeWidth='1.2' strokeLinejoin='round' className='stroke-txt-accent/40' />

            <path d={spokes} strokeWidth='1.5' strokeDasharray='3 5' strokeLinecap='round' className='stroke-txt-accent/60' />

            {outposts.map((node) => (
                <circle key={node.index} cx={node.x} cy={node.y} r='2.2' strokeWidth='1' className='fill-base-2 stroke-txt-accent/70' />
            ))}

            {relays.map((node) => (
                <Spark key={node.index} id={id} x={node.x} y={node.y} r={1.6} />
            ))}

            <Spark id={id} x={100} y={50} r={2.4} />

            <Spark id={id} x={143.3} y={125} r={2.4} />

            <Spark id={id} x={56.7} y={125} r={2.4} />

            <ellipse cx='100' cy='144' rx='44' ry='12' fill={`url(#${id}-glow)`} />

            <ellipse cx='100' cy='147' rx='34' ry='6' fill={`url(#${id}-shadow)`} />

            {/* A block, drawn as a cube lit from the upper left: the bright top, the left side in half light, the right side in shade. */}
            <g strokeWidth='1.5' strokeLinejoin='round'>
                <path d='M65 80 L100 100 V140 L65 120 Z' fill={`url(#${id}-side)`} stroke={`url(#${id}-side)`} />

                <path d='M100 100 L135 80 V120 L100 140 Z' className='fill-btn-primary-active stroke-btn-primary-active' />

                <path d='M100 100 L135 80 V120 L100 140 Z' className='fill-tint-dark/15' />

                <path d='M100 60 L135 80 L100 100 L65 80 Z' fill={`url(#${id}-fill)`} stroke={`url(#${id}-fill)`} />
            </g>

            <path d='M100 60 L135 80 L100 100 L65 80 Z' fill={`url(#${id}-sheen)`} />

            <path d='M65 80 L100 60 L135 80' stroke={`url(#${id}-rim)`} strokeWidth='1.2' strokeLinejoin='round' strokeLinecap='round' />

            <path d='M65 80 L100 100 L135 80 M100 100 V140' stroke={ink} strokeOpacity='0.5' strokeWidth='1.2' strokeLinejoin='round' strokeLinecap='round' />

            <path
                d='M100 69 L119 80 L100 91 L81 80 Z'
                fill={ink}
                fillOpacity='0.14'
                stroke={ink}
                strokeOpacity='0.75'
                strokeWidth='1.3'
                strokeLinejoin='round'
            />

            <path d='M100 75 L109 80 L100 85 L91 80 Z' fill={ink} />

            <path d='M72 95 L86 103 M72 104 L93 116 M72 113 L81 118.1' stroke={ink} strokeOpacity='0.4' strokeWidth='2' strokeLinecap='round' />

            <g fill={ink}>
                <circle cx='109' cy='124' r='1.7' />
                <circle cx='116' cy='120' r='1.7' fillOpacity='0.6' />
                <circle cx='123' cy='116' r='1.7' fillOpacity='0.35' />
            </g>

            {peers.map((peer) => {
                const r = peer.index % 2 === 0 ? 11 : 8;

                return (
                    <g key={peer.index}>
                        <circle cx={peer.x} cy={peer.y} r={r + 9} fill={`url(#${id}-glow)`} fillOpacity='0.6' />

                        <circle cx={peer.x} cy={peer.y} r={r + 3} strokeWidth='1' className='fill-base-2 stroke-line' />

                        <Ball id={id} x={peer.x} y={peer.y} r={r} />
                    </g>
                );
            })}

            <Sparkle id={id} x={172} y={166} size={4} />

            <Sparkle id={id} x={32} y={32} size={5} />
        </svg>
    );
}

const shackle = 'M86 100 V85 A14 14 0 0 1 114 85 V100',
    shield = 'M100 24 C118 35 138 42 158 44 V98 C158 136 134 162 100 177 C66 162 42 136 42 98 V44 C62 42 82 35 100 24 Z';

export function IntroArtSecure() {
    const id = useArtId();

    return (
        <svg fill='none' viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg' className={artSize}>
            <ArtDefs id={id}>
                <linearGradient id={`${id}-lock`} x1='0' y1='0' x2='0' y2='1'>
                    <stop offset='0.35' stopOpacity='0' style={cyan} />
                    <stop offset='1' stopOpacity='0.35' style={cyan} />
                </linearGradient>

                <clipPath id={`${id}-shield`}>
                    <path d={shield} />
                </clipPath>
            </ArtDefs>

            <Backdrop id={id} />

            <ellipse cx='100' cy='189' rx='40' ry='6' fill={`url(#${id}-shadow)`} />

            {/* The same outline a little lower: the shield's thickness, seen under its lower edge. */}
            <path d={shield} transform='translate(0 6)' className='fill-btn-primary-active' />

            <path d={shield} transform='translate(0 6)' className='fill-tint-dark/25' />

            <path d={shield} fill={`url(#${id}-fill)`} />

            <g clipPath={`url(#${id}-shield)`}>
                <path d='M100 20 H164 V184 H100 Z' className='fill-btn-primary-active/40' />

                <circle cx='64' cy='48' r='72' fill={`url(#${id}-sheen)`} />

                {/* Clipped to the outline, so only the inner half of this stroke shows: a rim of light inside the edge. */}
                <path d={shield} stroke={`url(#${id}-rim)`} strokeWidth='3' />
            </g>

            {/* Scaled about the middle, so the stroke is drawn thicker to come out at the width of the others. */}
            <path
                d={shield}
                transform='translate(100 100) scale(0.8) translate(-100 -100)'
                fill={ink}
                fillOpacity='0.08'
                stroke={ink}
                strokeOpacity='0.4'
                strokeWidth='1.8'
                strokeLinejoin='round'
            />

            <path d='M47.8 56 V90' stroke={ink} strokeOpacity='0.35' strokeWidth='2.6' strokeLinecap='round' />

            <g transform='translate(0 5)' opacity='0.4'>
                <path d={shackle} strokeWidth='7.5' className='stroke-btn-primary-active' />

                <rect x='73' y='97' width='54' height='41' rx='10' className='fill-btn-primary-active' />
            </g>

            <path d={shackle} stroke={ink} strokeWidth='7.5' />

            <path d='M88.6 100 V85 A11.4 11.4 0 0 1 111.4 85 V100' strokeWidth='2.2' className='stroke-btn-primary/25' />

            <rect x='73' y='97' width='54' height='41' rx='10' fill={ink} />

            <rect x='73' y='97' width='54' height='41' rx='10' fill={`url(#${id}-lock)`} />

            <rect x='75.5' y='99.5' width='49' height='36' rx='7.5' strokeWidth='1' className='stroke-btn-primary/15' />

            <path d='M96.8 116.5 A5.5 5.5 0 1 1 103.2 116.5 L104.3 126.3 Q104.5 128 102.8 128 H97.2 Q95.5 128 95.7 126.3 Z' fill={`url(#${id}-side)`} />

            <Sparkle id={id} x={30} y={64} size={6} />

            <Sparkle id={id} x={172} y={130} size={5} />

            <Sparkle id={id} x={165} y={26} size={3.5} />
        </svg>
    );
}
