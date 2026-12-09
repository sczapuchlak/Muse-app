import React, { useRef, useState } from 'react';
import { Animated, PanResponder, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Icon } from './Icon';

/**
 * Drag-to-reorder for short lists (routine steps, routines). Hold the grip, move, let go. Rows may have different
 * heights; the list measures them. No extra native dependency, so it runs in Expo Go.
 * Accessibility: each row also gets "Move up" / "Move down" actions for VoiceOver.
 */
export function DraggableList<T>({ items, keyOf, render, onMove, onDragging, handleInRow }: { items: T[]; keyOf: (t: T) => string; render: (t: T, i: number, handle?: React.ReactNode) => React.ReactNode; /** the row places the drag handle itself (render's third argument) instead of it trailing the row */ handleInRow?: boolean; onMove: (from: number, to: number) => void; /** lets a scrolling parent pause while a row is held */ onDragging?: (active: boolean) => void }) {
  const heights = useRef<number[]>([]);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const dy = useRef(new Animated.Value(0)).current;
  // Latest props for the long-lived responders (a responder recreated mid-gesture drops the drag).
  const live = useRef({ count: items.length, onMove, onDragging });
  live.current = { count: items.length, onMove, onDragging };
  const target = (from: number, offset: number) => {
    let to = from, moved = offset;
    if (offset > 0) { while (to < live.current.count - 1 && moved > (heights.current[to + 1] ?? 0) / 2) { moved -= heights.current[to + 1] ?? 0; to++; } }
    else { while (to > 0 && -moved > (heights.current[to - 1] ?? 0) / 2) { moved += heights.current[to - 1] ?? 0; to--; } }
    return to;
  };
  const responders = useRef(new Map<number, ReturnType<typeof PanResponder.create>>()).current;
  const responder = (index: number) => {
    const existing = responders.get(index);
    if (existing) return existing;
    const end = (g: { dy: number } | null) => {
      const to = g ? target(index, g.dy) : index;
      setDrag(null); dy.setValue(0); live.current.onDragging?.(false);
      if (to !== index) live.current.onMove(index, to);
    };
    const r = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => { dy.setValue(0); setDrag({ from: index, to: index }); live.current.onDragging?.(true); void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined); },
      onPanResponderMove: (_, g) => { dy.setValue(g.dy); const to = target(index, g.dy); setDrag((d) => (d && d.to !== to ? (void Haptics.selectionAsync().catch(() => undefined), { from: index, to }) : d)); },
      onPanResponderRelease: (_, g) => end(g),
      onPanResponderTerminate: () => end(null),
    });
    responders.set(index, r);
    return r;
  };
  const draggedHeight = drag ? heights.current[drag.from] ?? 0 : 0;
  return (
    <View>
      {items.map((item, i) => {
        const dragging = drag?.from === i;
        let shift = 0;
        if (drag && !dragging) { if (drag.from < i && i <= drag.to) shift = -draggedHeight; if (drag.to <= i && i < drag.from) shift = draggedHeight; }
        return (
          <Animated.View key={keyOf(item)} onLayout={(e: LayoutChangeEvent) => { heights.current[i] = e.nativeEvent.layout.height; }}
            style={{ flexDirection: 'row', alignItems: 'center', zIndex: dragging ? 10 : 0, opacity: dragging ? 0.92 : 1, transform: [{ translateY: dragging ? dy : shift }, { scale: dragging ? 1.02 : 1 }] }}
            accessibilityActions={[{ name: 'moveUp', label: 'Move up' }, { name: 'moveDown', label: 'Move down' }]}
            onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'moveUp' && i > 0) onMove(i, i - 1); if (e.nativeEvent.actionName === 'moveDown' && i < items.length - 1) onMove(i, i + 1); }}>
            {handleInRow ? <View style={{ flex: 1 }}>{render(item, i, <View {...responder(i).panHandlers} hitSlop={8} accessibilityLabel="Drag to reorder" style={{ width: 22, height: 34, alignItems: 'center', justifyContent: 'center' }}><Icon name="grip" size={14} strokeWidth={2} /></View>)}</View> : <>
            <View style={{ flex: 1 }}>{render(item, i)}</View>
            <View {...responder(i).panHandlers} hitSlop={8} accessibilityLabel="Drag to reorder" style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="grip" size={18} strokeWidth={2.4} />
            </View></>}
          </Animated.View>
        );
      })}
    </View>
  );
}

/** Array move helper. */
export function moved<T>(list: T[], from: number, to: number): T[] { const next = [...list]; const [x] = next.splice(from, 1); next.splice(to, 0, x!); return next; }
