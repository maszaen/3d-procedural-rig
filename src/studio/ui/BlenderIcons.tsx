/**
 * BlenderIcons.tsx — Ikon Vektor SVG Presisi Blender 4.2 (Mendukung Warna Semantik Data-Block Blender).
 */
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement>;
const base = { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none' } as const;

export const IconBlenderLogo = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8.5" cy="9" r="4.5" stroke="#EA7600" strokeWidth="1.6" />
    <circle cx="8.5" cy="9" r="1.8" fill="#2680EB" />
    <path d="M5 5.5L11.5 3.2M3 9H5" stroke="#EA7600" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const IconView3D = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 2L13.5 5.2V10.8L8 14L2.5 10.8V5.2L8 2Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
    <path d="M8 8V14M8 8L13.5 5.2M8 8L2.5 5.2" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const IconOutliner = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="3.5" cy="4" r="1.3" fill="currentColor" />
    <path d="M6.5 4H13.5M3.5 5.5V12H6.5M3.5 8.5H6.5M8 8.5H13.5M8 12H13.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const IconDopeSheet = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4.5 3L7 5.5L4.5 8L2 5.5L4.5 3Z" fill="currentColor" />
    <path d="M11.5 3L14 5.5L11.5 8L9 5.5L11.5 3Z" fill="currentColor" />
    <path d="M8 8.5L10.5 11L8 13.5L5.5 11L8 8.5Z" fill="currentColor" />
  </svg>
);

export const IconObjectTransform = (p: P) => (
  <svg {...base} {...p}>
    <rect x="4" y="4" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.45" />
    <path d="M2 5V2H5M11 2H14V5M14 11V14H11M5 14H2V11" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

export const IconConstraint = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6.2 9.8L9.8 6.2M4.5 11.5C3.1 10.1 3.1 7.9 4.5 6.5L6 5C7.4 3.6 9.6 3.6 11 5M11.5 4.5C12.9 5.9 12.9 8.1 11.5 9.5L10 11C8.6 12.4 6.4 12.4 5 11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const IconWorld = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.35" />
    <ellipse cx="8" cy="8" rx="2.6" ry="5.5" stroke="currentColor" strokeWidth="1.15" />
    <path d="M2.6 8H13.4" stroke="currentColor" strokeWidth="1.15" />
  </svg>
);

export const IconOutput = (p: P) => (
  <svg {...base} {...p}>
    <rect x="3" y="2.5" width="10" height="7.5" rx="1" stroke="currentColor" strokeWidth="1.35" />
    <path d="M5.5 13.5H10.5M8 10V13.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
  </svg>
);

export const IconScene = (p: P) => (
  <svg {...base} {...p}>
    <path d="M2.5 12.5L6.5 5.5L9.5 10L11.5 7.5L13.5 12.5H2.5Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
    <circle cx="11.5" cy="4.2" r="1.3" fill="currentColor" />
  </svg>
);

export const IconCamera = (p: P) => (
  <svg {...base} {...p}>
    <rect x="2" y="4.5" width="8.5" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
    <path d="M10.5 6.8L14 4.8V11.2L10.5 9.2V6.8Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);

export const IconCameraSolid = (p: P) => (
  <svg {...base} {...p}>
    <rect x="2" y="4.5" width="8.5" height="7" rx="1.2" fill="currentColor" />
    <path d="M10.5 6.8L14 4.8V11.2L10.5 9.2Z" fill="currentColor" />
  </svg>
);

export const IconLens = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.4" />
    <circle cx="8" cy="8" r="2.3" stroke="currentColor" strokeWidth="1.2" />
    <path d="M8 2.5L9.6 5.7M13.5 8L10.3 9.6M8 13.5L6.4 10.3M2.5 8L5.7 6.4" stroke="currentColor" strokeWidth="1.1" />
  </svg>
);

export const IconCurve = (p: P) => (
  <svg {...base} {...p}>
    <path d="M2.5 13C6.5 13 6.5 3 13.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="2.5" cy="13" r="1.5" fill="currentColor" />
    <circle cx="13.5" cy="3" r="1.5" fill="currentColor" />
  </svg>
);

export const IconCollection = (p: P) => (
  <svg {...base} {...p}>
    <rect x="2.2" y="3.5" width="11.6" height="9.2" rx="1.2" stroke="currentColor" strokeWidth="1.35" />
    <path d="M2.2 6.2H13.8" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const IconActor = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="3.8" r="1.8" stroke="currentColor" strokeWidth="1.35" />
    <path d="M8 5.8V10.2M4.2 7.2H11.8M8 10.2L5.5 14M8 10.2L10.5 14" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconBone = (p: P) => (
  <svg {...base} {...p}>
    <path d="M5.4 10.6L10.6 5.4" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    <circle cx="3.8" cy="10.2" r="1.4" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="5.8" cy="12.2" r="1.4" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="10.2" cy="3.8" r="1.4" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="12.2" cy="5.8" r="1.4" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const IconTarget = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="8" r="4.2" stroke="currentColor" strokeWidth="1.35" />
    <path d="M8 1.8V4.2M8 11.8V14.2M1.8 8H4.2M11.8 8H14.2" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
  </svg>
);

export const IconCursor = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 2.5L12.5 8.2L8.3 9.2L6.6 13.2L4 2.5Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
  </svg>
);

export const IconMove = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 2V14M2 8H14M8 2L6.2 3.8M8 2L9.8 3.8M8 14L6.2 12.2M8 14L9.8 12.2M2 8L3.8 6.2M2 8L3.8 9.8M14 8L12.2 6.2M14 8L12.2 9.8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconHandPan = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6.2 8V3.5M8.2 7.8V2.8M10.2 8V3.5M12 8.8V5.2M4.2 9.2L5.8 7.8H12V11.2C12 12.8 10.6 14 8.8 14H7.2C5.5 14 4.2 12.7 4.2 11V9.2Z" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconGridOrtho = (p: P) => (
  <svg {...base} {...p}>
    <rect x="2.5" y="2.5" width="11" height="11" stroke="currentColor" strokeWidth="1.3" />
    <path d="M6.2 2.5V13.5M9.8 2.5V13.5M2.5 6.2H13.5M2.5 9.8H13.5" stroke="currentColor" strokeWidth="1.05" />
  </svg>
);

export const IconSearch = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="7" cy="7" r="4.2" stroke="currentColor" strokeWidth="1.35" />
    <path d="M10.2 10.2L13.5 13.5" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
  </svg>
);

export const IconShadingWire = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.3" />
    <ellipse cx="8" cy="8" rx="2.5" ry="5.5" stroke="currentColor" strokeWidth="1.0" />
    <path d="M2.5 8H13.5" stroke="currentColor" strokeWidth="1.0" />
  </svg>
);

export const IconShadingSolid = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="8" r="5.5" fill="currentColor" fillOpacity="0.72" stroke="currentColor" strokeWidth="1.25" />
  </svg>
);

export const IconShadingMaterial = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.3" />
    <path d="M8 2.5A5.5 5.5 0 0 1 13.5 8H8V2.5Z" fill="currentColor" />
    <path d="M8 13.5A5.5 5.5 0 0 1 2.5 8H8V13.5Z" fill="currentColor" />
  </svg>
);

export const IconShadingRendered = (p: P) => (
  <svg {...base} {...p}>
    <defs>
      <mask id="bl-shade-rendered-cut">
        <rect width="16" height="16" fill="white" />
        <circle cx="6.2" cy="6" r="1.7" fill="black" />
      </mask>
    </defs>
    <circle cx="8" cy="8" r="5.5" fill="currentColor" mask="url(#bl-shade-rendered-cut)" />
  </svg>
);

export const IconEye = ({ off, ...p }: P & { off?: boolean }) => (
  <svg {...base} {...p}>
    <path d="M1.8 8C3.2 5 5.4 3.6 8 3.6C10.6 3.6 12.8 5 14.2 8C12.8 11 10.6 12.4 8 12.4C5.4 12.4 3.2 11 1.8 8Z" stroke="currentColor" strokeWidth="1.35" />
    {!off && <circle cx="8" cy="8" r="1.8" fill="currentColor" />}
    {off && <path d="M3 13L13 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />}
  </svg>
);

export const IconLock = ({ locked, ...p }: P & { locked?: boolean }) => (
  <svg {...base} {...p}>
    <rect x="3.5" y="7.5" width="9" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.35" />
    {locked ? (
      <path d="M5.5 7.5V5.3C5.5 3.9 6.6 2.8 8 2.8C9.4 2.8 10.5 3.9 10.5 5.3V7.5" stroke="currentColor" strokeWidth="1.35" />
    ) : (
      <path d="M5.5 7.5V5.3C5.5 3.9 6.6 2.8 8 2.8C9.1 2.8 10 3.4 10.3 4.3" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    )}
  </svg>
);

export const IconOverlays = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="6.5" cy="8" r="4" stroke="currentColor" strokeWidth="1.35" />
    <circle cx="9.8" cy="8" r="4" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.35" />
  </svg>
);

export const IconPiP = (p: P) => (
  <svg {...base} {...p}>
    <rect x="2" y="3" width="12" height="10" rx="1.3" stroke="currentColor" strokeWidth="1.35" />
    <rect x="8.2" y="7.8" width="4.4" height="3.8" rx="0.6" fill="currentColor" />
  </svg>
);

export const IconPlay = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4.5 3.2L12.5 8L4.5 12.8V3.2Z" fill="currentColor" />
  </svg>
);

export const IconPause = (p: P) => (
  <svg {...base} {...p}>
    <rect x="4.2" y="3.2" width="2.6" height="9.6" rx="0.5" fill="currentColor" />
    <rect x="9.2" y="3.2" width="2.6" height="9.6" rx="0.5" fill="currentColor" />
  </svg>
);

export const IconJumpStart = (p: P) => (
  <svg {...base} {...p}>
    <rect x="3" y="3.5" width="1.8" height="9" fill="currentColor" />
    <path d="M12.2 3.5L5.8 8L12.2 12.5V3.5Z" fill="currentColor" />
  </svg>
);

export const IconJumpEnd = (p: P) => (
  <svg {...base} {...p}>
    <rect x="11.2" y="3.5" width="1.8" height="9" fill="currentColor" />
    <path d="M3.8 3.5L10.2 8L3.8 12.5V3.5Z" fill="currentColor" />
  </svg>
);

export const IconStepPrev = (p: P) => (
  <svg {...base} {...p}>
    <path d="M10.5 3.8L5.2 8L10.5 12.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconStepNext = (p: P) => (
  <svg {...base} {...p}>
    <path d="M5.5 3.8L10.8 8L5.5 12.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconMarkerCut = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 2.5H12V9.5L8 13.5L4 9.5V2.5Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
  </svg>
);

export const IconScissors = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="4.5" cy="4.5" r="2" stroke="currentColor" strokeWidth="1.3" />
    <circle cx="4.5" cy="11.5" r="2" stroke="currentColor" strokeWidth="1.3" />
    <path d="M6.2 5.8L13.5 12.2M6.2 10.2L13.5 3.8" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
  </svg>
);

export const IconPlus = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 3V13M3 8H13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const IconDuplicate = (p: P) => (
  <svg {...base} {...p}>
    <rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1" stroke="currentColor" strokeWidth="1.3" />
    <path d="M3 10.5V3.8C3 3.35 3.35 3 3.8 3H10.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

export const IconTrash = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3.5 4.8H12.5M6.2 4.8V3.2H9.8V4.8M5 4.8L5.6 13H10.4L11 4.8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconSound = ({ muted, ...p }: P & { muted?: boolean }) => (
  <svg {...base} {...p}>
    <path d="M3 6.2H5.8L9.5 3.2V12.8L5.8 9.8H3V6.2Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
    {muted ? (
      <path d="M11.2 6.2L14 9.8M14 6.2L11.2 9.8" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    ) : (
      <path d="M11.5 5.5C12.6 6.7 12.6 9.3 11.5 10.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    )}
  </svg>
);

/* ── Set ikon tambahan (garis 1.4, currentColor, grid 16) — pengganti simbol unicode di UI ── */
const S = { stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const IconKeyPrev = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6 4L2.5 8L6 12" {...S} />
    <path d="M11 4.5L14 8L11 11.5L8 8Z" fill="currentColor" />
  </svg>
);
export const IconKeyNext = (p: P) => (
  <svg {...base} {...p}>
    <path d="M10 4L13.5 8L10 12" {...S} />
    <path d="M5 4.5L8 8L5 11.5L2 8Z" fill="currentColor" />
  </svg>
);
export const IconKey = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 2.5L13.5 8L8 13.5L2.5 8Z" fill="currentColor" />
  </svg>
);
export const IconShotPrev = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 3.5V12.5" {...S} />
    <rect x="6" y="4.5" width="7.5" height="7" rx="1" {...S} />
  </svg>
);
export const IconShotNext = (p: P) => (
  <svg {...base} {...p}>
    <path d="M13 3.5V12.5" {...S} />
    <rect x="2.5" y="4.5" width="7.5" height="7" rx="1" {...S} />
  </svg>
);
export const IconChevronLeft = (p: P) => (
  <svg {...base} {...p}>
    <path d="M10 3.5L5.5 8L10 12.5" {...S} />
  </svg>
);
export const IconChevronRight = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6 3.5L10.5 8L6 12.5" {...S} />
  </svg>
);
export const IconZoomFit = (p: P) => (
  <svg {...base} {...p}>
    <path d="M2.5 6V2.5H6M10 2.5H13.5V6M13.5 10V13.5H10M6 13.5H2.5V10" {...S} />
  </svg>
);
export const IconMagnet = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3.5 2.5V8A4.5 4.5 0 0 0 12.5 8V2.5H10V8A2 2 0 0 1 6 8V2.5Z" {...S} />
    <path d="M3.5 5H6M10 5H12.5" {...S} />
  </svg>
);
export const IconReset = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 8A5 5 0 1 0 4.6 4.3" {...S} />
    <path d="M3 2.5V5.5H6" {...S} />
  </svg>
);
export const IconRecord = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="8" r="4" fill="currentColor" />
  </svg>
);
export const IconFly = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="8" r="5.5" {...S} />
    <path d="M8 4.5V8L10.5 9.5" {...S} />
    <path d="M8 1V2.5M15 8H13.5M8 15V13.5M1 8H2.5" {...S} />
  </svg>
);
export const IconFocus = (p: P) => (
  <svg {...base} {...p}>
    <path d="M2.5 5.5V2.5H5.5M10.5 2.5H13.5V5.5M13.5 10.5V13.5H10.5M5.5 13.5H2.5V10.5" {...S} />
    <circle cx="8" cy="8" r="2" {...S} />
  </svg>
);
export const IconClose = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 4L12 12M12 4L4 12" {...S} />
  </svg>
);
export const IconMirror = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 2V14" {...S} strokeDasharray="1.5 1.5" />
    <path d="M6 4.5L2.5 11.5H6Z" {...S} />
    <path d="M10 4.5L13.5 11.5H10Z" {...S} />
  </svg>
);
export const IconMergeDown = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 2.5V10M4.5 7L8 10.5L11.5 7M3 13.5H13" {...S} />
  </svg>
);
export const IconHuman = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="3.5" r="1.8" {...S} />
    <path d="M8 5.5V10M4.5 7.5L8 6.8L11.5 7.5M8 10L5.5 14M8 10L10.5 14" {...S} />
  </svg>
);
export const IconHorse = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 13.5V9.5C3 8 4 7 5.5 7H9L11 3.5L12.2 4.5L13.5 4.5L13.8 6.5L12 7.2V9.5C12 10.5 11.5 11 11 11.3V13.5" {...S} />
    <path d="M5 13.5V10.8M9.5 13.5V10.8" {...S} />
  </svg>
);
export const IconTrain = (p: P) => (
  <svg {...base} {...p}>
    <rect x="3" y="2.5" width="10" height="9" rx="2" {...S} />
    <path d="M3 7.5H13M5.5 14L6.5 11.5M10.5 14L9.5 11.5" {...S} />
    <circle cx="6" cy="9.5" r="0.6" fill="currentColor" />
    <circle cx="10" cy="9.5" r="0.6" fill="currentColor" />
  </svg>
);
export const IconLayers = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 2.5L14 5.5L8 8.5L2 5.5Z" {...S} />
    <path d="M2 8.5L8 11.5L14 8.5M2 11L8 14L14 11" {...S} />
  </svg>
);
export const IconFilm = (p: P) => (
  <svg {...base} {...p}>
    <rect x="2.5" y="3" width="11" height="10" rx="1.2" {...S} />
    <path d="M5 3V13M11 3V13M2.5 6H5M2.5 10H5M11 6H13.5M11 10H13.5" {...S} />
  </svg>
);
export const IconBookmark = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4.5 2.5H11.5V13.5L8 11L4.5 13.5Z" {...S} />
  </svg>
);
export const IconSliders = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 4.5H13M3 8H13M3 11.5H13" {...S} />
    <circle cx="6" cy="4.5" r="1.4" fill="#303030" {...S} />
    <circle cx="10.5" cy="8" r="1.4" fill="#303030" {...S} />
    <circle cx="5" cy="11.5" r="1.4" fill="#303030" {...S} />
  </svg>
);
export const IconGear = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="8" r="2.2" {...S} />
    <path d="M8 1.8V3.6M8 12.4V14.2M1.8 8H3.6M12.4 8H14.2M3.6 3.6L4.9 4.9M11.1 11.1L12.4 12.4M3.6 12.4L4.9 11.1M11.1 4.9L12.4 3.6" {...S} />
  </svg>
);
export const IconChevronDown = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3.5 6L8 10.5L12.5 6" {...S} />
  </svg>
);
export const IconStop = (p: P) => (
  <svg {...base} {...p}>
    <rect x="4" y="4" width="8" height="8" rx="1.2" fill="currentColor" />
  </svg>
);
