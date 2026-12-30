/**
 * Native density scale. Independent of the web's CSS: Muse iOS is tighter than Muse Web on purpose
 * (approved 2026-12-06: "same Muse, less unnecessary space on iPhone"). Never import these into web.
 */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;
/** Screen gutters and card padding: compact but readable. */
export const layout = { gutter: 12, cardPad: 10, sectionGap: 16, rowGap: 4, minTouch: 44 } as const;
/** The rhythm at the top of every screen (Dec 30, 2026): safe area → title → tagline → navigation → content. Screen applies it; a screen that scrolls itself starts its content with `content`. */
export const header = { top: 16, tagline: 12, nav: 20, content: 20 } as const;

export const fonts = {
  display: 'MuseFrauncesDisplay',
  displayRegular: 'MuseFrauncesQuote',
  editorial: 'MuseFrauncesEditorial',
  editorialTitle: 'MuseFrauncesTitle',
  editorialSemibold: 'MuseFrauncesSemibold',
  reading: 'MuseFrauncesReading',
  editorialSubheading: 'MuseFrauncesSubheading',
  editorialBold: 'MuseFrauncesBold',
  /** Fraunces italic 700 (opsz 15.68): Atlas superlative titles */
  editorialBoldItalic: 'MuseFrauncesBoldItalic',
  uiExtraBold: 'MuseJakartaExtraBold',
  editorialStat: 'MuseFrauncesStat',
  uiHeading: 'MuseJakartaHeading',
  /** .type-numeric inside editorial numbers (weight 620): the streak count */
  editorialNumeric: 'MuseFrauncesNumeral',
  editorialTileValue: 'MuseFrauncesTileValue',
  editorialItalic: 'MuseFrauncesQuote',
  ui: 'MuseJakartaRegular',
  /** Plus Jakarta Sans italic 400: placeholders where Production sets font-style: italic */
  uiItalic: 'MuseJakartaItalic',
  uiMedium: 'MuseJakartaMedium',
  uiSemibold: 'MuseJakartaSemibold',
  uiBold: 'MuseJakartaBold',
} as const;

/** Type ramp (pt). Dynamic Type scales these; maxFontSizeMultiplier caps only the display sizes. */
export const type = {
  display: { fontFamily: fonts.display, fontSize: 23, lineHeight: 27, letterSpacing: -0.4 },
  title: { fontFamily: fonts.display, fontSize: 19, lineHeight: 23, letterSpacing: -0.3 },
  section: { fontFamily: fonts.display, fontSize: 16, lineHeight: 20, letterSpacing: -0.2 },
  heading: { fontFamily: fonts.uiHeading, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 21 },
  reading: { fontFamily: fonts.reading, fontSize: 16, lineHeight: 25 },
  quote: { fontFamily: fonts.editorialItalic, fontSize: 16, lineHeight: 23 },
  label: { fontFamily: fonts.uiMedium, fontSize: 13, lineHeight: 17 },
  meta: { fontFamily: fonts.uiMedium, fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  eyebrow: { fontFamily: fonts.uiSemibold, fontSize: 11, lineHeight: 14, letterSpacing: 0.9, textTransform: 'uppercase' as const },
  numeric: { fontFamily: fonts.uiHeading, fontSize: 19, lineHeight: 23, fontVariant: ['tabular-nums' as const] },
} as const;
export type TypeVariant = keyof typeof type;
