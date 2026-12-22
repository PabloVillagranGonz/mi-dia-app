import { canMove, dropIndex, indexOfStart, moveActivity } from '../reorder';
import { buildTimeline } from '../timeline';

type Act = Parameters<typeof moveActivity>[0][number];

const act = (id: string, start_time: string, end_time: string, extra: Partial<Act> = {}): Act => ({
  id,
  start_time,
  end_time,
  kind: 'task',
  origin: 'template',
  external_id: null,
  split_group_id: null,
  ...extra,
});
const fixed = (id: string, s: string, e: string) => act(id, s, e, { kind: 'fixed' });

// Lunes de la rutina base
const day = [
  fixed('Dormir', '00:30', '09:00'),
  fixed('Desayuno', '09:00', '09:30'),
  act('Deporte', '09:30', '10:30'),
  act('Programar', '10:30', '12:30'),
  act('Instrumento', '12:30', '13:30'),
  act('Casa', '13:30', '14:00'),
  fixed('Comida', '14:00', '16:00'),
  act('Tarde', '16:00', '18:00'),
  act('Tarde2', '18:00', '20:00'),
  fixed('Cena', '21:30', '22:30'),
];

/** Suelta `id` delante de lo que empieza a `before` y devuelve los cambios como texto. */
function move(acts: Act[], id: string, before: string | null) {
  const r = moveActivity(acts, id, indexOfStart(buildTimeline(acts), before));
  return r.ok ? r.changes.map((c) => `${c.start_time}-${c.end_time} ${c.id}`) : r.reason;
}

describe('moveActivity', () => {
  test('subir dentro del tramo desplaza las de en medio', () => {
    expect(move(day, 'Instrumento', '09:30')).toEqual(['09:30-10:30 Instrumento', '10:30-11:30 Deporte', '11:30-13:30 Programar']);
  });

  test('bajar dentro del tramo', () => {
    expect(move(day, 'Deporte', '13:30')).toEqual(['09:30-11:30 Programar', '11:30-12:30 Instrumento', '12:30-13:30 Deporte']);
  });

  test('soltarla en su sitio no cambia nada', () => {
    expect(move(day, 'Deporte', '09:30')).toEqual([]);
    expect(move(day, 'Deporte', '10:30')).toEqual([]);
  });

  test('pasar al otro lado de un hueco del mismo tramo conserva el hueco', () => {
    expect(move(day, 'Tarde', '21:30')).toEqual(['16:00-18:00 Tarde2', '19:30-21:30 Tarde']);
  });

  test('a otro tramo: ocupa el tiempo libre y no toca el tramo de origen', () => {
    expect(move(day, 'Deporte', '20:00')).toEqual(['20:00-21:00 Deporte']);
    expect(move(day, 'Deporte', '21:30')).toEqual(['20:30-21:30 Deporte']);
    expect(move(day, 'Deporte', '18:00')).toEqual(['18:00-19:00 Deporte', '19:00-21:00 Tarde2']);
  });

  test('a otro tramo, con el hueco delante: adelanta lo justo', () => {
    const acts = [fixed('F', '10:00', '11:00'), act('A', '12:00', '13:00'), fixed('G', '13:00', '14:00'), act('X', '14:00', '15:00')];
    expect(move(acts, 'X', '13:00')).toEqual(['11:00-12:00 A', '12:00-13:00 X']);
  });

  test('a otro tramo repartiendo entre dos huecos', () => {
    const acts = [
      fixed('F', '00:00', '11:00'),
      act('A', '11:30', '12:00'),
      fixed('G', '12:30', '14:00'),
      act('X', '14:00', '15:00'),
    ];
    expect(move(acts, 'X', '12:00')).toEqual(['11:00-11:30 A', '11:30-12:30 X']);
  });

  test('si no cabe, no se mueve', () => {
    expect(move(day, 'Programar', '18:00')).toBe('no_room');
    expect(move(day, 'Tarde', '09:30')).toBe('no_room');
    expect(move(day, 'Deporte', '09:00')).toBe('no_room'); // entre dos fijas pegadas
  });

  test('fijas, Google y las que cruzan medianoche no se arrastran', () => {
    expect(move(day, 'Comida', '09:30')).toBe('locked');
    expect(canMove(act('g', '10:00', '11:00', { external_id: 'gcal:a:b' }))).toBe(false);
    expect(canMove(act('m', '23:00', '24:00', { split_group_id: 'g' }))).toBe(false);
  });

  test('un evento no se desplaza al mover otras, pero sí si se arrastra él', () => {
    const acts = [act('A', '10:00', '11:00'), act('Cita', '11:00', '12:00', { origin: 'event' }), act('B', '12:00', '13:00')];
    expect(move(acts, 'B', '10:00')).toEqual(['09:00-10:00 B']);
    expect(move(acts, 'Cita', '10:00')).toEqual(['10:00-11:00 Cita', '11:00-12:00 A']);
  });

  test('en ningún movimiento posible hay solapes ni cambian duraciones ni anclas', () => {
    const items = buildTimeline(day);
    const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    for (const a of day) {
      for (let to = 0; to <= items.length; to++) {
        const r = moveActivity(day, a.id, to);
        if (!r.ok) continue;
        const after = day
          .map((x) => ({ ...x, ...r.changes.find((c) => c.id === x.id) }))
          .sort((x, y) => mins(x.start_time) - mins(y.start_time));
        after.forEach((x, i) => {
          const before = day.find((d) => d.id === x.id)!;
          expect(mins(x.end_time) - mins(x.start_time)).toBe(mins(before.end_time) - mins(before.start_time));
          if (x.kind === 'fixed') expect(x).toEqual(before);
          if (i) expect(mins(after[i - 1].end_time)).toBeLessThanOrEqual(mins(x.start_time));
        });
      }
    }
  });
});

describe('dropIndex', () => {
  const items = buildTimeline(day); // hueco inicial, 8 actividades, hueco, Cena, hueco
  const heights = items.map(() => 80);

  test('cambia de sitio al pasar la mitad de la fila vecina', () => {
    expect(dropIndex(items, heights, 4, 0)).toBe(4);
    expect(dropIndex(items, heights, 4, 39)).toBe(4);
    expect(dropIndex(items, heights, 4, 41)).toBe(6);
    expect(dropIndex(items, heights, 4, -41)).toBe(3);
  });

  test('no pasa del primer ni del último hueco', () => {
    expect(dropIndex(items, heights, 4, -5000)).toBe(1);
    expect(dropIndex(items, heights, 4, 5000)).toBe(items.length - 1);
  });
});
