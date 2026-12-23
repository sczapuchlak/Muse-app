import React, { useState } from 'react';
import { StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { validCoverUrl } from '@/lib/whimsy/books';

/**
 * Every book cover (Bookshelf.tsx BookCover's rule): an HTTPS image, kept in the memory and disk cache so covers show
 * at once on later visits instead of loading again. The caller's no-cover look (`fallback`) shows while the image is
 * still on its way and stays when the address is not HTTPS or the image fails, so a slow cover host never leaves an
 * empty box.
 */
export function CoverImage({ uri, style, contentFit = 'cover', blurRadius, fallback = null, onError }: { uri: string | null | undefined; style?: StyleProp<ImageStyle>; contentFit?: 'cover' | 'contain'; blurRadius?: number; fallback?: React.ReactNode; /** for callers that switch to their own no-cover layout */ onError?: () => void }) {
  const [failed, setFailed] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  if (!uri || !validCoverUrl(uri) || failed === uri) return <>{fallback}</>;
  return (
    <View style={[style as StyleProp<ViewStyle>, { overflow: 'hidden' }]}>
      {loaded !== uri && fallback ? <View style={StyleSheet.absoluteFill}>{fallback}</View> : null}
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit={contentFit} blurRadius={blurRadius} cachePolicy="memory-disk" recyclingKey={uri} transition={120}
        onLoad={() => setLoaded(uri)} onError={() => { setFailed(uri); onError?.(); }} accessibilityIgnoresInvertColors />
    </View>
  );
}
