// Lista de un día (actividades + huecos) en la que las tareas se arrastran manteniéndolas pulsadas.
// La usan la línea de tiempo (Hoy y vista de un día) y la rutina base. Reglas en src/domain/reorder.ts.

import { useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import type { HHMM } from '@/data';
import { canMove, dropIndex, moveActivity, startAt, type Movable, type SlotChange } from '@/domain/reorder';
import { buildTimeline, type Gap, type TimelineItem } from '@/domain/timeline';
import { useLongPressDrag } from '@/hooks/useLongPressDrag';
import { colors } from '@/theme';

const ROW_MIN_HEIGHT = 72;

/** Cómo pintar una actividad según el arrastre. */
export interface DragState {
  /** Horario que enseñar: el que tendría al soltar, o el suyo. */
  start_time: HHMM;
  end_time: HHMM;
  /** Se está arrastrando esta. */
  lifted: boolean;
  /** Arrastrándola, encima de un sitio donde no cabe. */
  noRoom: boolean;
  /** Para el Pressable de la tarjeta (nativo). */
  pressProps: { onLongPress?: () => void; onPressOut?: () => void };
}

interface Props<T extends Movable> {
  activities: T[];
  renderActivity: (a: T, state: DragState) => ReactNode;
  renderGap: (gap: Gap, dim: boolean) => ReactNode;
  /** Si está, las tareas se pueden arrastrar. `before`: hora de lo que queda debajo (null = al final). Devuelve si se guardó. */
  onMove?: (a: T, before: HHMM | null) => Promise<boolean>;
  /** Para bloquear el desplazamiento de la pantalla mientras se arrastra (nativo). */
  onDragChange?: (dragging: boolean) => void;
  /** Posición de cada fila al colocarse. */
  onRowLayout?: (item: TimelineItem<T>, y: number) => void;
}

const keyOf = <T extends Movable>(i: TimelineItem<T>) => (i.kind === 'gap' ? `gap-${i.start_time}` : i.activity.id);

const withChanges = <T extends Movable>(acts: T[], changes: SlotChange[]): T[] =>
  acts.map((a) => {
    const c = changes.find((x) => x.id === a.id);
    return c ? { ...a, start_time: c.start_time, end_time: c.end_time } : a;
  });

export function DragList<T extends Movable>({ activities, renderActivity, renderGap, onMove, onDragChange, onRowLayout }: Props<T>) {
  // Lo recién soltado se ve en su sitio sin esperar a que se guarde; caduca al llegar datos nuevos
  const [saving, setSaving] = useState<{ base: T[]; changes: SlotChange[] } | null>(null);
  const pending = saving?.base === activities ? saving.changes : null;
  const shown = useMemo(() => (pending ? withChanges(activities, pending) : activities), [activities, pending]);
  const items = useMemo(() => buildTimeline(shown), [shown]);

  const heights = useRef(new Map<string, number>());
  const [dy] = useState(() => new Animated.Value(0));
  const [drag, setDrag] = useState<{ id: string; to: number; height: number } | null>(null);
  const from = drag ? items.findIndex((i) => i.kind === 'activity' && i.activity.id === drag.id) : -1;
  const dragging = from >= 0 ? drag : null;

  const rowHeights = () => items.map((i) => heights.current.get(keyOf(i)) ?? ROW_MIN_HEIGHT);

  function finish() {
    setDrag(null);
    onDragChange?.(false);
  }

  /** Vuelve a su sitio sin cambiar nada. */
  function putBack() {
    setDrag((d) => (d ? { ...d, to: from } : d));
    Animated.timing(dy, { toValue: 0, duration: 160, useNativeDriver: false }).start(({ finished }) => {
      if (finished) finish();
    });
  }

  const container = useRef<ComponentRef<typeof View>>(null);
  const gesture = useLongPressDrag(container, {
    canDrag: (id) => !!onMove && !pending && shown.some((a) => a.id === id && canMove(a)),
    onStart: (id) => {
      const index = items.findIndex((i) => i.kind === 'activity' && i.activity.id === id);
      if (index < 0) return;
      dy.stopAnimation();
      dy.setValue(0);
      setDrag({ id, to: index, height: rowHeights()[index] });
      onDragChange?.(true);
    },
    onMove: (delta) => {
      if (!dragging) return;
      dy.setValue(delta);
      const to = dropIndex(items, rowHeights(), from, delta);
      if (to !== dragging.to) setDrag({ ...dragging, to });
    },
    onEnd: async (cancelled) => {
      if (!dragging) return finish();
      const { id, to } = dragging;
      const plan = moveActivity(shown, id, to);
      const a = shown.find((x) => x.id === id);
      if (cancelled || !onMove || !a || !plan.ok || !plan.changes.length) return putBack();
      setSaving({ base: activities, changes: plan.changes });
      finish();
      if (!(await onMove(a, startAt(items, to)))) setSaving(null);
    },
  });

  // Mientras se arrastra, cada tarea enseña la hora que tendría al soltar
  const plan = dragging ? moveActivity(shown, dragging.id, dragging.to) : null;
  const preview = plan?.ok ? new Map(plan.changes.map((c) => [c.id, c])) : null;

  function shiftOf(index: number): number {
    if (!dragging) return 0;
    if (index > from && index < dragging.to) return -dragging.height;
    if (index < from && index >= dragging.to) return dragging.height;
    return 0;
  }

  return (
    <View ref={container} {...gesture.containerProps}>
      {items.map((item, index) => {
        const key = keyOf(item);
        const onLayout = (e: LayoutChangeEvent) => {
          heights.current.set(key, e.nativeEvent.layout.height);
          onRowLayout?.(item, e.nativeEvent.layout.y);
        };

        if (item.kind === 'gap') {
          return (
            <Row key={key} shift={shiftOf(index)} dragging={!!dragging} onLayout={onLayout}>
              {renderGap(item, !!dragging)}
            </Row>
          );
        }
        const a = item.activity;
        const lifted = dragging?.id === a.id;
        const { start_time, end_time } = preview?.get(a.id) ?? a;
        return (
          <Row
            key={key}
            shift={shiftOf(index)}
            dragging={!!dragging}
            dy={lifted ? dy : undefined}
            onLayout={onLayout}
            rowProps={gesture.rowProps(a.id)}
          >
            {renderActivity(a, {
              start_time,
              end_time,
              lifted,
              noRoom: lifted && plan?.ok === false,
              pressProps: onMove && canMove(a) ? gesture.pressProps(a.id) : {},
            })}
          </Row>
        );
      })}
    </View>
  );
}

interface RowProps {
  /** Desplazamiento para dejar sitio a la que se arrastra. */
  shift: number;
  dragging: boolean;
  /** Solo la fila arrastrada: sigue al dedo. */
  dy?: Animated.Value;
  onLayout: (e: LayoutChangeEvent) => void;
  rowProps?: { id?: string };
  children: ReactNode;
}

function Row({ shift, dragging, dy, onLayout, rowProps, children }: RowProps) {
  const [offset] = useState(() => new Animated.Value(0));
  useLayoutEffect(() => {
    if (!dragging) {
      // Al soltar, la lista ya sale en el orden nuevo: sin animación para que no salte
      offset.stopAnimation();
      offset.setValue(0);
      return;
    }
    Animated.timing(offset, { toValue: shift, duration: 150, useNativeDriver: false }).start();
  }, [shift, dragging, offset]);

  return (
    <Animated.View {...rowProps} onLayout={onLayout} style={[dy && styles.lifted, { transform: [{ translateY: dy ?? offset }] }]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  lifted: { zIndex: 10, elevation: 10, backgroundColor: colors.bg },
});
