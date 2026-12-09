import type { GestureResponderEvent } from 'react-native';

/**
 * Where the last tap landed (window coordinates). Production's GlassPopover opens against the button that opened it;
 * natively a popover reads the last tap as that anchor, so every popover sits by its trigger without each caller
 * measuring. Recorded by a capture-phase handler that never claims the touch.
 */
let last = { x: 0, y: 0, at: 0 };
export function recordTouch(e: GestureResponderEvent): false {
  const { pageX, pageY } = e.nativeEvent;
  last = { x: pageX, y: pageY, at: Date.now() };
  return false;
}
export const lastTouch = () => last;
