import React from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';
import { gradientCss } from '@/lib/profile/gradients';
import { CssGradient } from './CssGradient';

/** Creator-exclusive banners are artwork (public/banners/*.svg with blur filters iOS can't draw), bundled as PNG renders. */
const art: Record<string, number> = {
  'supernova-haze': require('../../assets/banners/supernova-haze.png'),
  'disco-cosmos': require('../../assets/banners/disco-cosmos.png'),
};

/** A profile banner or Showcase gradient by id: the artwork for creator exclusives, otherwise the CSS gradient. */
export function BannerPaint({ id, style }: { id: string; style: StyleProp<ImageStyle> }) {
  const src = art[id];
  return src ? <Image source={src} resizeMode="cover" style={style} accessibilityIgnoresInvertColors /> : <CssGradient css={gradientCss(id)} style={style as object} />;
}
