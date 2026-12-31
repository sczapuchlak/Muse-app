import { useEffect, useRef } from 'react';
import { useNavigation } from 'expo-router';

/**
 * Back for a page whose sections share one route (Dreamscapes, Tarot, The Cosmos, Fortunes, Money). The tab shell only knows
 * pages, so Back from Dream Decoder used to leave for whichever page came before Dreamscapes (Journal, Stephanie's Dec 30 report).
 * Back now returns to the section you came from; once there is none, it leaves. Leaving the page forgets the way back.
 */
export function useTabBack<T extends string>(tab: T, go: (tab: T) => void): () => boolean {
  const trail = useRef<T[]>([]), last = useRef(tab), returning = useRef(false), nav = useNavigation();
  useEffect(() => {
    const from = last.current; if (from === tab) return;
    last.current = tab;
    if (returning.current) { returning.current = false; return; }
    trail.current = [...trail.current.filter((t) => t !== from && t !== tab), from];
  }, [tab]);
  useEffect(() => {
    // A page inside its own stack (a symbol, a card) keeps the trail; only leaving the page itself clears it.
    const page = nav.getState()?.type === 'tab' ? nav : nav.getParent() ?? nav;
    return page.addListener('blur' as never, (() => { trail.current = []; }) as never);
  }, [nav]);
  return () => { const to = trail.current.pop(); if (!to) return false; returning.current = true; go(to); return true; };
}
