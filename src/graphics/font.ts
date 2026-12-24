/** Huruf film: Google Sans, disimpan di public/fonts supaya sama di komputer mana pun dan tanpa internet. */
export const FILM_FONT = '"Google Sans", "Segoe UI", system-ui, sans-serif';

const load = async (file: string, unicodeRange: string) => {
  const face = await new FontFace('Google Sans', `url(/fonts/${file}.woff2)`, { weight: '400 700', unicodeRange }).load();
  document.fonts.add(face);
};
/** Tunggu ini sebelum menggambar huruf ke kanvas. Yang terlanjur digambar memakai huruf cadangan. */
export const fontsReady: Promise<void> = typeof document === 'undefined' || !document.fonts
  ? Promise.resolve()
  : Promise.all([load('google-sans', 'U+0-FF, U+131, U+152-153, U+2BB-2DC, U+2000-206F, U+20AC, U+2122, U+2191-2193, U+2212, U+2215'), load('google-sans-ext', 'U+100-2BA, U+1E00-1EFF, U+20A0-20AB, U+20AD-20C4')])
      .then(() => undefined, (e: unknown) => console.warn('Google Sans could not be loaded, using the fallback font.', e));
