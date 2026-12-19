import React from 'react';
import Svg, { Path } from 'react-native-svg';

/**
 * A plain filled heart, drawn. The "♥" character renders as the red emoji heart on iPhone whatever colour is asked
 * for, so a white heart on a pink badge vanished. Same shape as ReadingStreak's heart.
 */
export function HeartGlyph({ size = 9, color }: { size?: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M12 20.6s-7.3-4.5-9.4-9.1C1.1 8.1 3.2 4.6 6.7 4.6c2 0 3.5 1.1 4.3 2.5.8-1.4 2.3-2.5 4.3-2.5 3.5 0 5.6 3.5 4.1 6.9-2.1 4.6-9.4 9.1-9.4 9.1z" fill={color} /></Svg>;
}
