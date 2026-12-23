import { Platform } from 'react-native';

/** Duración de una animación: 0 si en la web se ha pedido reducir el movimiento. */
export function motionMs(ms: number): number {
  const reduce = Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return reduce ? 0 : ms;
}

export const NATIVE_DRIVER = Platform.OS !== 'web';
