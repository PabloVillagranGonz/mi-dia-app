// Arrastrar una tarea dentro de su día, o de un día de la rutina base (spec §4.6).
//
// La línea de tiempo se divide en tramos separados por «anclas»: actividades fijas, eventos y
// mitades de una actividad que cruza medianoche. Mover una tarea nunca cambia la hora de un ancla.
// - Dentro de su tramo: se reordena y las de en medio se desplazan (los huecos también cuentan).
// - A otro tramo: deja libre su sitio y ocupa «Tiempo libre» del nuevo, empujando lo justo.

import type { DayActivity, HHMM } from '@/data/types';
import { fromRange, toRange, type Slot } from './intervals';
import { buildTimeline, type TimelineItem } from './timeline';

/** Actividad de un día o de la rutina base (que no tiene `origin` ni `external_id`). */
export type Movable = Slot & Pick<DayActivity, 'id' | 'kind' | 'split_group_id'> & Partial<Pick<DayActivity, 'origin' | 'external_id'>>;

export interface SlotChange extends Slot {
  id: string;
}

export type MoveResult = { ok: true; changes: SlotChange[] } | { ok: false; reason: 'locked' | 'no_room' };

/** ¿Se puede arrastrar? Las fijas, las de Google y las que cruzan medianoche, no. */
export function canMove(a: Omit<Movable, keyof Slot | 'id'>): boolean {
  return a.kind === 'task' && !a.external_id && !a.split_group_id;
}

const slotOf = <T extends Slot>(i: TimelineItem<T>): Slot => (i.kind === 'gap' ? i : i.activity);
const durationOf = <T extends Slot>(i: TimelineItem<T>): number => {
  const r = toRange(slotOf(i));
  return r.end - r.start;
};

/** Posición (en la línea de tiempo) del elemento que empieza a esa hora; null = al final. -1 si no hay. */
export function indexOfStart<T extends Slot>(items: readonly TimelineItem<T>[], start: HHMM | null): number {
  return start === null ? items.length : items.findIndex((i) => slotOf(i).start_time === start);
}

/** Hora de inicio del elemento en esa posición (inversa de `indexOfStart`). */
export function startAt<T extends Slot>(items: readonly TimelineItem<T>[], index: number): HHMM | null {
  return index < items.length ? slotOf(items[index]).start_time : null;
}

/**
 * Horarios que cambian al soltar `id` delante del elemento `to` de la línea de tiempo
 * (`to` = nº de elementos → al final). No muta nada.
 */
export function moveActivity<T extends Movable>(activities: readonly T[], id: string, to: number): MoveResult {
  const items = buildTimeline(activities);
  const from = items.findIndex((i) => i.kind === 'activity' && i.activity.id === id);
  const moved = items[from];
  if (!moved || moved.kind === 'gap' || !canMove(moved.activity)) return { ok: false, reason: 'locked' };
  if (to === from || to === from + 1) return { ok: true, changes: [] };

  // Un evento manual tiene su hora: solo se mueve si es él el que se arrastra
  const isAnchor = (i: TimelineItem<T>) =>
    i.kind === 'activity' && i.activity.id !== id && (!canMove(i.activity) || i.activity.origin === 'event');
  let lo = to;
  while (lo > 0 && !isAnchor(items[lo - 1])) lo--;
  let hi = to;
  while (hi < items.length && !isAnchor(items[hi])) hi++;
  if (lo === hi) return { ok: false, reason: 'no_room' };

  const segment = items.slice(lo, hi);
  const at = to - lo;
  const durations = segment.map(durationOf);
  const sameSegment = from >= lo && from < hi;
  if (!sameSegment && !takeFreeTime(segment, durations, at, durationOf(moved))) return { ok: false, reason: 'no_room' };

  const entries = segment.map((item, i) => ({ item, duration: durations[i] }));
  entries.splice(at, 0, { item: moved, duration: durationOf(moved) });
  if (sameSegment) entries.splice(from - lo + (from >= to ? 1 : 0), 1); // su sitio de antes

  const changes: SlotChange[] = [];
  let cursor = toRange(slotOf(segment[0])).start;
  for (const { item, duration } of entries) {
    const slot = fromRange({ start: cursor, end: cursor + duration });
    cursor += duration;
    if (item.kind === 'gap') continue;
    const a = item.activity;
    if (a.start_time !== slot.start_time || a.end_time !== slot.end_time) changes.push({ id: a.id, ...slot });
  }
  return { ok: true, changes };
}

/** Resta `need` minutos a los huecos más cercanos a `at` (modifica `durations`). false si no hay bastante. */
function takeFreeTime<T extends Slot>(segment: readonly TimelineItem<T>[], durations: number[], at: number, need: number): boolean {
  const gaps: { index: number; distance: number }[] = [];
  let distance = 0;
  for (let i = at; i < segment.length; i++) {
    if (segment[i].kind === 'gap') gaps.push({ index: i, distance });
    else distance++;
  }
  distance = 0;
  for (let i = at - 1; i >= 0; i--) {
    if (segment[i].kind === 'gap') gaps.push({ index: i, distance });
    else distance++;
  }
  gaps.sort((a, b) => a.distance - b.distance); // estable: a igual distancia, antes el de después
  for (const g of gaps) {
    const take = Math.min(need, durations[g.index]);
    durations[g.index] -= take;
    need -= take;
  }
  return need === 0;
}

/**
 * Dónde caería el elemento `from` si se arrastra `dy` píxeles, según el alto de cada fila.
 * No se ofrece ir antes del primer hueco (00:00) ni después del último (24:00).
 */
export function dropIndex<T extends Slot>(items: readonly TimelineItem<T>[], heights: readonly number[], from: number, dy: number): number {
  const tops: number[] = [];
  heights.reduce((y, h, i) => ((tops[i] = y), y + h), 0);
  const middle = (i: number) => tops[i] + heights[i] / 2;
  let to = from;
  if (dy > 0) {
    const bottom = tops[from] + heights[from] + dy;
    for (let i = from + 1; i < items.length && bottom > middle(i); i++) to = i + 1;
  } else {
    const top = tops[from] + dy;
    for (let i = from - 1; i >= 0 && top < middle(i); i--) to = i;
  }
  const min = items[0]?.kind === 'gap' ? 1 : 0;
  const max = items[items.length - 1]?.kind === 'gap' ? items.length - 1 : items.length;
  return Math.min(Math.max(to, min), max);
}
