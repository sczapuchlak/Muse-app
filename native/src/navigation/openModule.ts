import { router } from 'expo-router';

/**
 * Opens a module inside the tab shell the same way a bottom-bar tap does (navigateToTab on the tab navigator).
 * URL navigation (router.push/navigate) into the shell did not switch tabs on device, so the TabBar registers this.
 */
let toTab: ((name: string) => boolean) | null = null;
export const registerTabNavigator = (fn: typeof toTab) => { toTab = fn; };
/** `path` like '/books' or '/mindspace/board'; falls back to the router for anything outside the shell. */
export function openModule(path: string) {
  const name = path.replace(/^\//, '').split('/')[0] || 'index';
  const rest = path.replace(/^\/[^/]+/, '');
  if (toTab?.(name)) { if (rest) setTimeout(() => router.navigate(path as never), 0); return; }
  router.navigate(path as never);
}
