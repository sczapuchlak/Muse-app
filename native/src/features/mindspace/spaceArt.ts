/** The bundled space pictures (public/space-art): the same files the web serves, so a space looks the same everywhere. */
export const artFiles: Record<string, { wide: number; small: number }> = {
  'year-ahead': { wide: require('../../../../public/space-art/year-ahead.webp'), small: require('../../../../public/space-art/year-ahead-s.webp') },
  'coven': { wide: require('../../../../public/space-art/coven.webp'), small: require('../../../../public/space-art/coven-s.webp') },
  'apartment': { wide: require('../../../../public/space-art/apartment.webp'), small: require('../../../../public/space-art/apartment-s.webp') },
  'voyage': { wide: require('../../../../public/space-art/voyage.webp'), small: require('../../../../public/space-art/voyage-s.webp') },
  'atelier': { wide: require('../../../../public/space-art/atelier.webp'), small: require('../../../../public/space-art/atelier-s.webp') },
  'suitcase': { wide: require('../../../../public/space-art/suitcase.webp'), small: require('../../../../public/space-art/suitcase-s.webp') },
  'market': { wide: require('../../../../public/space-art/market.webp'), small: require('../../../../public/space-art/market-s.webp') },
  'sparkle-clean': { wide: require('../../../../public/space-art/sparkle-clean.webp'), small: require('../../../../public/space-art/sparkle-clean-s.webp') },
  'ribbons': { wide: require('../../../../public/space-art/ribbons.webp'), small: require('../../../../public/space-art/ribbons-s.webp') },
  'list-paper': { wide: require('../../../../public/space-art/list-paper.webp'), small: require('../../../../public/space-art/list-paper-s.webp') },
};
