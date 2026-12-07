import React from 'react';
import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { type, type TypeVariant } from '@native/theme/tokens';
import { useColors } from '@native/theme/ThemeProvider';
import { useInk } from '@native/theme/ink';

type Tone = 'text' | 'muted' | 'card' | 'cardMuted' | 'accent' | 'link' | 'onAccent' | 'urgency' | 'success';
export type MuseTextProps = TextProps & { variant?: TypeVariant; tone?: Tone; color?: string; center?: boolean };

/** Every piece of Muse text. Respects Dynamic Type; large display sizes cap at 1.4× so headers don't explode. */
export function Text({ variant = 'body', tone = 'text', color, center, style, ...rest }: MuseTextProps) {
  const c = useColors();
  const ink = useInk();
  const tones: Record<Tone, string> = {
    text: ink.text, muted: ink.muted, card: c.cardInk, cardMuted: c.cardMuted, accent: ink.accent,
    link: ink.inCard ? ink.accent : c.link, onAccent: c.onAccent, urgency: ink.inCard ? ink.accent : c.urgency, success: ink.inCard ? ink.accent : c.success,
  };
  const big = variant === 'display' || variant === 'title' || variant === 'numeric';
  return (
    <RNText
      maxFontSizeMultiplier={big ? 1.4 : 2}
      {...rest}
      style={[type[variant] as TextStyle, { color: color ?? tones[tone] }, center && { textAlign: 'center' }, style]}
    />
  );
}
