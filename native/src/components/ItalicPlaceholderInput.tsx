import React, { forwardRef } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { fonts } from '@native/theme/tokens';

/** Fraunces faces swap to the italic quote face; everything else to Plus Jakarta italic. */
const italicOf = (family?: string) => (family && family.startsWith('MuseFraunces') ? fonts.editorialItalic : fonts.uiItalic);

/**
 * A TextInput whose placeholder is italic, as on Production's `.muse-compass ::placeholder { font-style: italic }`.
 * React Native can't style the placeholder alone, so the face switches only while the field is empty.
 */
export const ItalicPlaceholderInput = forwardRef<React.ElementRef<typeof TextInput>, TextInputProps>(function ItalicPlaceholderInput({ style, ...props }, ref) {
  const empty = !props.value && !props.defaultValue && !!props.placeholder;
  if (!empty) return <TextInput ref={ref} style={style} {...props} />;
  const flat = StyleSheet.flatten(style) ?? {};
  return <TextInput ref={ref} style={[style, { fontFamily: italicOf(flat.fontFamily as string | undefined), fontWeight: undefined }]} {...props} />;
});
