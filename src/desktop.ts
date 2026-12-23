/** Berjalan sebagai aplikasi desktop (desktop/main.ts), bukan tab browser: Ctrl+W dan Alt sepenuhnya milik Rigmo. */
export const isDesktop = () => typeof window !== 'undefined' && !!window.rigmoDesktop;
