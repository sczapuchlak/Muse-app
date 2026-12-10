import React from 'react';
import { View } from 'react-native';
import { Text } from './Text';

/**
 * Keeps one broken part of a page from taking the whole page down. The failure shows as a quiet note naming the part
 * and the error, so a problem that only happens with real data on iPhone can be reported and fixed.
 */
export class SectionBoundary extends React.Component<{ name: string; children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.warn(`[${this.props.name}]`, error); }
  render() {
    if (!this.state.error) return this.props.children;
    return <View style={{ paddingVertical: 6 }}><Text variant="meta" tone="muted">{this.props.name} couldn’t be drawn on this iPhone: {this.state.error.message}</Text></View>;
  }
}

/** Runs a calculation; if it throws, returns the fallback and remembers the message for the page to show. */
export function safely<T>(fn: () => T, fallback: T, errors?: string[]): T {
  try { return fn(); } catch (e) { errors?.push(e instanceof Error ? e.message : String(e)); return fallback; }
}
