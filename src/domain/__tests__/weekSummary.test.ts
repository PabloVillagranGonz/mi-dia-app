import type { DayActivity } from '@/data/types';
import { awakeWindow, categoryHours, dayDigest, isNight, placeIn } from '../weekSummary';

const act = (start_time: string, end_time: string, title: string, extra: Partial<DayActivity> = {}) => ({
  start_time,
  end_time,
  title,
  kind: 'task' as DayActivity['kind'],
  origin: 'template' as DayActivity['origin'],
  done: false,
  category_id: 'c' as string | null,
  split_group_id: null as string | null,
  ...extra,
});
const sleep = act('00:30', '09:00', 'Dormir', { kind: 'fixed' });

describe('vista Semana', () => {
  test('dormir es de noche; un bolo o una cena, no', () => {
    expect(isNight(sleep)).toBe(true);
    expect(isNight(act('23:00', '24:00', 'Dormir', { kind: 'fixed', split_group_id: 'g' }))).toBe(true);
    expect(isNight(act('21:30', '24:00', 'Cena', { kind: 'fixed' }))).toBe(false);
    expect(isNight(act('00:00', '01:00', 'Bolo', { kind: 'fixed', origin: 'event' }))).toBe(false);
  });

  test('franja: horas enteras, sin dormir ni lo que acaba de madrugada', () => {
    expect(awakeWindow([sleep, act('09:30', '10:30', 'Deporte'), act('21:30', '22:30', 'Cena', { kind: 'fixed' })])).toEqual({ start: 540, end: 1380 });
    expect(awakeWindow([act('10:00', '11:00', 'Leer'), act('00:00', '01:00', 'Bolo', { origin: 'event' })])).toEqual({ start: 600, end: 660 });
    expect(awakeWindow([sleep])).toEqual({ start: 480, end: 1440 });
  });

  test('sitio en la franja, recortado', () => {
    const w = { start: 600, end: 1200 };
    expect(placeIn(w, act('11:00', '12:00', 'x'))).toEqual({ left: 0.1, width: 0.1 });
    expect(placeIn(w, act('09:00', '15:00', 'x'))).toEqual({ left: 0, width: 0.5 });
    expect(placeIn(w, act('00:00', '09:00', 'x'))).toBeNull();
  });

  test('resumen del día: eventos aparte, tareas sin repetir y lo que queda', () => {
    const d = dayDigest(
      [
        act('19:00', '22:00', 'Ensayo', { origin: 'event' }),
        act('16:00', '18:00', 'Practicar'),
        act('12:00', '13:00', 'Practicar'),
        act('09:00', '10:00', 'Deporte'),
        act('10:00', '11:00', 'Leer', { done: true }),
        act('14:00', '16:00', 'Comida', { kind: 'fixed' }),
      ],
      12 * 60 + 30,
    );
    expect(d.events.map((a) => a.title)).toEqual(['Ensayo']);
    expect(d.taskTitles).toEqual(['Deporte', 'Leer', 'Practicar']);
    expect(d.upcoming.map((a) => a.start_time)).toEqual(['12:00', '16:00', '19:00']);
    expect(d.missed).toBe(1);
  });

  test('horas por categoría: solo tareas, con lo hecho', () => {
    expect(
      categoryHours([
        sleep,
        act('09:00', '10:00', 'a', { category_id: 'salud', done: true }),
        act('10:00', '12:00', 'b', { category_id: 'musica', done: true }),
        act('16:00', '17:30', 'c', { category_id: 'musica' }),
      ]),
    ).toEqual([
      { category_id: 'musica', planned: 210, done: 120 },
      { category_id: 'salud', planned: 60, done: 60 },
    ]);
  });
});
