/**
 * Native density scale. Independent of the web's CSS: Muse iOS is tighter than Muse Web on purpose
 * (approved 2026-12-06: "same Muse, less unnecessary space on iPhone"). Never import these into web.
 */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;
/** Screen gutters and card padding: compact but readable. */
export const layout = { gutter: 12, cardPad: 10, sectionGap: 10, rowGap: 4, minTouch: 44 } as const;

export const fonts = {
  // Fraunces exactly as the web sets it (variable font, "SOFT" 100, "WONK" 0, optical size auto), cut into static
  // instances by scripts/make-fraunces.py at the optical size each role is drawn at (iOS can't set font axes).
  display: 'MuseFrauncesDisplay-Italic500',
  displayRegular: 'MuseFrauncesDisplay-Italic400',
  editorial: 'MuseFrauncesEditorial-500',
  /** .type-numeric inside editorial numbers (weight 620): the streak count */
  editorialNumeric: 'MuseFrauncesNumeric-620',
  editorialItalic: 'MuseFrauncesQuote-Italic400',
  ui: 'PlusJakartaSans_400Regular',
  uiMedium: 'PlusJakartaSans_500Medium',
  uiSemibold: 'PlusJakartaSans_600SemiBold',
  uiBold: 'PlusJakartaSans_700Bold',
} as const;

/** Type ramp (pt). Dynamic Type scales these; maxFontSizeMultiplier caps only the display sizes. */
export const type = {
  display: { fontFamily: fonts.display, fontSize: 23, lineHeight: 27, letterSpacing: -0.4 },
  title: { fontFamily: fonts.display, fontSize: 19, lineHeight: 23, letterSpacing: -0.3 },
  section: { fontFamily: fonts.display, fontSize: 16, lineHeight: 20, letterSpacing: -0.2 },
  heading: { fontFamily: fonts.uiSemibold, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 21 },
  reading: { fontFamily: fonts.editorial, fontSize: 16, lineHeight: 25 },
  quote: { fontFamily: fonts.editorialItalic, fontSize: 16, lineHeight: 23 },
  label: { fontFamily: fonts.uiMedium, fontSize: 13, lineHeight: 17 },
  meta: { fontFamily: fonts.uiMedium, fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  eyebrow: { fontFamily: fonts.uiSemibold, fontSize: 11, lineHeight: 14, letterSpacing: 0.9, textTransform: 'uppercase' as const },
  numeric: { fontFamily: fonts.uiSemibold, fontSize: 19, lineHeight: 23, fontVariant: ['tabular-nums' as const] },
} as const;
export type TypeVariant = keyof typeof type;
