// Vista Semana (spec §5): horas en que se está despierto, qué enseñar de cada día y horas por categoría.

import type { DayActivity } from '@/data/types';
import { sortByStart, type Range } from './intervals';
import { DAY_MINUTES, toMinutes } from './time';

type Act = Pick<DayActivity, 'start_time' | 'end_time' | 'title' | 'kind' | 'origin' | 'done' | 'category_id' | 'split_group_id'>;

/** Lo mínimo para situarla en el día. La rutina base no tiene `origin`. */
type Timed = Pick<Act, 'start_time' | 'end_time' | 'kind' | 'split_group_id'> & Partial<Pick<Act, 'origin'>>;

/** Antes de esta hora aún es de noche: ni dormir ni un bolo que acaba tarde abren el día. */
const DAWN = 5 * 60;
const DEFAULT_WINDOW: Range = { start: 8 * 60, end: DAY_MINUTES };

/** Dormir: fija que empieza de madrugada, o la mitad que llega a medianoche. Un evento nunca lo es. */
export function isNight(a: Timed): boolean {
  if (a.kind !== 'fixed' || a.origin === 'event') return false;
  return toMinutes(a.start_time) < DAWN || (a.end_time === '24:00' && !!a.split_group_id);
}

/** Franja común a toda la semana, en horas enteras: de lo primero que se hace al levantarse a lo último. */
export function awakeWindow(acts: readonly Timed[]): Range {
  const awake = acts.filter((a) => !isNight(a) && toMinutes(a.start_time) >= DAWN);
  if (!awake.length) return DEFAULT_WINDOW;
  const start = Math.min(...awake.map((a) => toMinutes(a.start_time)));
  const end = Math.max(...awake.map((a) => toMinutes(a.end_time)));
  return { start: Math.floor(start / 60) * 60, end: Math.ceil(end / 60) * 60 };
}

/** Sitio de una actividad dentro de la franja (0–1), recortada a ella; null si queda fuera. */
export function placeIn(window: Range, a: Pick<Act, 'start_time' | 'end_time'>): { left: number; width: number } | null {
  const start = Math.max(toMinutes(a.start_time), window.start);
  const end = Math.min(toMinutes(a.end_time), window.end);
  if (end <= start) return null;
  const total = window.end - window.start;
  return { left: (start - window.start) / total, width: (end - start) / total };
}

export interface DayDigest<T> {
  events: T[];
  /** Nombres de las tareas que no son eventos, en orden y sin repetir. */
  taskTitles: string[];
  /** Tareas sin hacer que aún no han terminado (con `nowMinutes`; si no, todas las pendientes). */
  upcoming: T[];
  /** Tareas sin hacer cuya hora ya pasó. */
  missed: number;
}

export function dayDigest<T extends Act>(acts: readonly T[], nowMinutes: number | null = null): DayDigest<T> {
  const sorted = sortByStart(acts);
  const pending = sorted.filter((a) => a.kind === 'task' && !a.done);
  const upcoming = pending.filter((a) => nowMinutes == null || toMinutes(a.end_time) > nowMinutes);
  return {
    events: sorted.filter((a) => a.origin === 'event'),
    taskTitles: [...new Set(sorted.filter((a) => a.kind === 'task' && a.origin !== 'event').map((a) => a.title))],
    upcoming,
    missed: pending.length - upcoming.length,
  };
}

export interface CategoryHours {
  category_id: string | null;
  planned: number;
  done: number;
}

/** Minutos de tareas por categoría (las fijas no cuentan, como en el progreso), de más a menos. */
export function categoryHours(acts: readonly (Timed & Pick<Act, 'category_id'> & Partial<Pick<Act, 'done'>>)[]): CategoryHours[] {
  const map = new Map<string | null, CategoryHours>();
  for (const a of acts) {
    if (a.kind !== 'task') continue;
    const c = map.get(a.category_id) ?? { category_id: a.category_id, planned: 0, done: 0 };
    const minutes = toMinutes(a.end_time) - toMinutes(a.start_time);
    c.planned += minutes;
    if (a.done) c.done += minutes;
    map.set(a.category_id, c);
  }
  return [...map.values()].sort((a, b) => b.planned - a.planned);
}
