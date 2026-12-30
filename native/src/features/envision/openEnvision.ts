import { router } from 'expo-router';

/** Set by the Envision screen while it is in front, so a link from one of its sections to another keeps its way back. */
let inside: ((href: string, from?: { insights?: number }) => boolean) | null = null;
export const registerEnvision = (fn: typeof inside) => { inside = fn; };
export function openEnvision(href: string, from?: { insights?: number }) { if (!inside?.(href, from)) router.push(href as never); }
