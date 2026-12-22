// Mantener pulsado y arrastrar en vertical (nativo). La versión web está en useLongPressDrag.web.ts.
// El Pressable de la fila detecta la pulsación larga y, al mover el dedo, el contenedor le quita el gesto.
// En nativo la pantalla no se desplaza sola al llegar al borde (la app se usa como PWA).

import { useLayoutEffect, useState, type ComponentRef, type RefObject } from 'react';
import { PanResponder, type GestureResponderHandlers, type View } from 'react-native';

export interface DragCallbacks {
  canDrag: (id: string) => boolean;
  onStart: (id: string) => void;
  /** Píxeles desde el inicio (incluye lo que se haya desplazado la pantalla). */
  onMove: (dy: number) => void;
  onEnd: (cancelled: boolean) => void;
}

export interface LongPressDrag {
  containerProps: Partial<GestureResponderHandlers>;
  rowProps: (id: string) => { id?: string };
  pressProps: (id: string) => { onLongPress?: () => void; onPressOut?: () => void };
}

export type ContainerRef = RefObject<ComponentRef<typeof View> | null>;

class DragController {
  private state: 'idle' | 'pressed' | 'moving' = 'idle';
  private callbacks: DragCallbacks | null = null;

  setCallbacks(c: DragCallbacks) {
    this.callbacks = c;
  }

  readonly panHandlers = PanResponder.create({
    onMoveShouldSetPanResponderCapture: () => this.state === 'pressed',
    onPanResponderGrant: () => {
      this.state = 'moving';
    },
    onPanResponderMove: (_e, g) => this.callbacks?.onMove(g.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: () => this.end(false),
    onPanResponderTerminate: () => this.end(true),
  }).panHandlers;

  longPress(id: string) {
    if (!this.callbacks?.canDrag(id)) return;
    this.state = 'pressed';
    this.callbacks.onStart(id);
  }

  /** Soltar sin haber movido. Si ya se está arrastrando, el gesto es del contenedor. */
  pressOut() {
    if (this.state === 'pressed') this.end(true);
  }

  private end(cancelled: boolean) {
    if (this.state === 'idle') return;
    this.state = 'idle';
    this.callbacks?.onEnd(cancelled);
  }
}

export function useLongPressDrag(_container: ContainerRef, callbacks: DragCallbacks): LongPressDrag {
  const [controller] = useState(() => new DragController());
  useLayoutEffect(() => controller.setCallbacks(callbacks));

  return {
    containerProps: controller.panHandlers,
    rowProps: () => ({}),
    pressProps: (id) => ({ onLongPress: () => controller.longPress(id), onPressOut: () => controller.pressOut() }),
  };
}
