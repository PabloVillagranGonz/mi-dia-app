import { createMockStore } from '../mock/store';
import { CATEGORY_IDS } from '../mock/seed';
import { createRepository, type ActivityInput } from '../repository';
import type { DayActivity } from '../types';

const MON = '2026-11-09';
const TUE = '2026-11-10';
const SUN = '2026-11-15';
const NEXT_MON = '2026-11-16';

function setup(today = MON) {
  const store = createMockStore();
  const repo = createRepository(store, () => today);
  return { store, repo };
}

const input = (title: string, start_time: string, end_time: string, extra: Partial<ActivityInput> = {}): ActivityInput => ({
  title,
  start_time,
  end_time,
  category_id: CATEGORY_IDS.personal,
  kind: 'task',
  notify: true,
  ...extra,
});

const summary = (list: DayActivity[]) =>
  [...list].sort((a, b) => a.start_time.localeCompare(b.start_time)).map((a) => `${a.start_time}-${a.end_time} ${a.title}`);

describe('repositorio', () => {
  test('ensureWeek genera la semana una sola vez', async () => {
    const { repo } = setup();
    const w1 = await repo.ensureWeek(MON);
    const w2 = await repo.ensureWeek(MON);
    expect(w1.id).toBe(w2.id);
    expect(w1.source).toBe('auto');
    expect(await repo.getDay(MON)).toHaveLength(10);
  });

  test('avisa a los suscriptores al cambiar algo', async () => {
    const { repo } = setup();
    const spy = jest.fn();
    repo.subscribe(spy);
    await repo.ensureWeek(MON);
    expect(spy).toHaveBeenCalled();
  });

  test('marcar hecho hoy, no mañana', async () => {
    const { repo } = setup(MON);
    await repo.ensureWeek(MON);
    const [today] = await repo.getDay(MON);
    await repo.toggleDone(today.id);
    expect((await repo.getDay(MON)).find((a) => a.id === today.id)!.done).toBe(true);

    const [tomorrow] = await repo.getDay(TUE);
    await expect(repo.toggleDone(tomorrow.id)).rejects.toThrow('Solo puedes marcar como hechas');
  });

  test('marcar hecho también ayer, aunque sea de la semana anterior; antes de ayer no', async () => {
    const { store } = setup();
    let now = SUN;
    const repo = createRepository(store, () => now);
    await repo.ensureWeek(MON);
    await repo.addManual(SUN, input('Leer', '10:00', '11:00'));
    const [leer] = await repo.getDay(SUN);

    now = NEXT_MON;
    await repo.toggleDone(leer.id);
    expect((await repo.getDay(SUN))[0].done).toBe(true);
    await repo.toggleDone(leer.id);
    expect((await repo.getDay(SUN))[0]).toMatchObject({ done: false, done_at: null });

    now = '2026-11-17';
    await expect(repo.toggleDone(leer.id)).rejects.toThrow('de hoy y de ayer');
  });

  test('mover una tarea: recoloca, conserva lo hecho y «aplicar rutina» lo respeta', async () => {
    const { repo } = setup(MON);
    await repo.ensureWeek(MON);
    const find = async (title: string) => (await repo.getDay(TUE)).find((a) => a.title === title)!;
    await repo.setNote((await find('Deporte')).id, 'pierna');
    await repo.moveActivity((await find('Practicar instrumento')).id, '09:30');
    const expected = ['09:30-10:30 Practicar instrumento', '10:30-11:30 Deporte', '11:30-13:30 Programar / proyectos', '13:30-14:00 Casa y recados'];
    expect(summary(await repo.getDay(TUE)).slice(2, 6)).toEqual(expected);
    expect(await find('Deporte')).toMatchObject({ note: 'pierna', edited: true });
    expect((await find('Casa y recados')).edited).toBe(false);

    await repo.applyTemplateToCurrentWeek();
    expect(summary(await repo.getDay(TUE)).slice(2, 6)).toEqual(expected);
  });

  test('mover: errores claros', async () => {
    const { store, repo } = setup(MON);
    await repo.ensureWeek(MON);
    const day = await repo.getDay(MON);
    const id = (title: string) => day.find((a) => a.title === title)!.id;
    await expect(repo.moveActivity(id('Cena'), '09:30')).rejects.toThrow('no se puede mover');
    await expect(repo.moveActivity(id('Programar / proyectos'), '09:00')).rejects.toThrow('No cabe');
    await expect(repo.moveActivity(id('Deporte'), '12:07')).rejects.toThrow('ha cambiado');
    await expect(createRepository(store, () => TUE).moveActivity(id('Deporte'), '12:30')).rejects.toThrow('solo lectura');
    expect(await repo.getDay(MON)).toEqual(day);
  });

  test('mover en la rutina base: solo cambia ese día de la semana, y se puede aplicar a la semana', async () => {
    const { repo } = setup(MON);
    await repo.ensureWeek(MON);
    const before = await repo.getTemplates();
    const id = (title: string) => before.find((t) => t.weekday === 2 && t.title === title)!.id;
    await repo.moveTemplate(id('Practicar instrumento'), '09:30');

    const after = await repo.getTemplates();
    const slots = (w: number) =>
      after.filter((t) => t.weekday === w).map((t) => `${t.start_time}-${t.end_time} ${t.title}`).sort();
    const expected = ['09:30-10:30 Practicar instrumento', '10:30-11:30 Deporte', '11:30-13:30 Programar / proyectos'];
    expect(slots(2)).toEqual(expect.arrayContaining(expected));
    expect(after.filter((t) => t.weekday !== 2)).toEqual(before.filter((t) => t.weekday !== 2));
    expect(after.map((t) => t.id).sort()).toEqual(before.map((t) => t.id).sort());

    await repo.applyTemplateToCurrentWeek();
    expect(summary(await repo.getDay(TUE))).toEqual(expect.arrayContaining(expected));
  });

  test('mover en la rutina base: errores claros y sin cambios', async () => {
    const { repo } = setup(MON);
    const before = await repo.getTemplates();
    const id = (title: string) => before.find((t) => t.weekday === 1 && t.title === title)!.id;
    await expect(repo.moveTemplate(id('Cena'), '09:30')).rejects.toThrow('no se puede mover');
    await expect(repo.moveTemplate(id('Programar / proyectos'), '09:00')).rejects.toThrow('No cabe');
    await expect(repo.moveTemplate(id('Deporte'), '12:07')).rejects.toThrow('ha cambiado');
    expect(await repo.getTemplates()).toEqual(before);
  });

  test('días pasados en solo lectura', async () => {
    const { repo } = setup(TUE);
    await repo.ensureWeek(MON);
    const [yesterday] = await repo.getDay(MON);
    await expect(repo.setNote(yesterday.id, 'hola')).rejects.toThrow('solo lectura');
  });

  test('evento: recorta la rutina del día', async () => {
    const { repo } = setup();
    await repo.ensureWeek(MON);
    await repo.addEvent(MON, input('Ensayo charanga', '19:00', '22:00'));
    expect(summary(await repo.getDay(MON)).slice(-4)).toEqual([
      '16:00-18:00 Practicar instrumento',
      '18:00-19:00 Programar / proyectos',
      '19:00-22:00 Ensayo charanga',
      '22:00-22:30 Cena',
    ]);
  });

  test('evento que cruza la medianoche del domingo crea la semana siguiente y recorta su lunes', async () => {
    const { repo } = setup();
    await repo.ensureWeek(MON);
    await repo.addEvent(SUN, input('Bolo', '22:00', '01:00'));
    expect(summary(await repo.getDay(SUN))).toEqual(['22:00-24:00 Bolo']);
    const monday = summary(await repo.getDay(NEXT_MON));
    expect(monday.slice(0, 2)).toEqual(['00:00-01:00 Bolo', '01:00-09:00 Dormir']);
  });

  test('dos eventos solapados: error claro', async () => {
    const { repo } = setup();
    await repo.ensureWeek(MON);
    await repo.addEvent(MON, input('Ensayo', '19:00', '21:00'));
    await expect(repo.addEvent(MON, input('Bolo', '20:00', '23:00'))).rejects.toThrow('Se solapa con «Ensayo» (19:00–21:00).');
  });

  test('actividad manual que se solapa: error', async () => {
    const { repo } = setup();
    await repo.ensureWeek(MON);
    await expect(repo.addManual(MON, input('Leer', '21:00', '22:00'))).rejects.toThrow('Se solapa con «Cena»');
    await repo.addManual(MON, input('Leer', '22:30', '23:30'));
    expect(summary(await repo.getDay(MON))).toContain('22:30-23:30 Leer');
  });

  test('editar una actividad de plantilla la marca como editada; aplicar la rutina la respeta', async () => {
    const { repo } = setup(MON);
    await repo.ensureWeek(MON);
    const cenaMartes = (await repo.getDay(TUE)).find((a) => a.title === 'Cena')!;
    await repo.updateActivity(cenaMartes.id, input('Cena', '22:00', '23:00', { kind: 'fixed', category_id: CATEGORY_IDS.salud }));

    const conservatorio = (await repo.getTemplates()).find((t) => t.weekday === 2 && t.title === 'Conservatorio')!;
    await repo.saveTemplate(
      { ...input('Conservatorio', '16:00', '21:00', { category_id: CATEGORY_IDS.musica }), weekday: 2 },
      conservatorio.id,
    );
    await repo.applyTemplateToCurrentWeek();

    expect(summary(await repo.getDay(TUE)).slice(-2)).toEqual(['16:00-21:00 Conservatorio', '22:00-23:00 Cena']);
  });

  test('rutina base: cruzar medianoche crea dos filas enlazadas; borrar una borra las dos', async () => {
    const { repo } = setup();
    await repo.saveTemplate({ ...input('Estudiar', '23:00', '00:30'), weekday: 7 });
    const rows = (await repo.getTemplates()).filter((t) => t.title === 'Estudiar');
    expect(rows.map((r) => `${r.weekday} ${r.start_time}-${r.end_time}`).sort()).toEqual(['1 00:00-00:30', '7 23:00-24:00']);
    expect(rows[0].split_group_id).toBeTruthy();
    expect(rows[0].split_group_id).toBe(rows[1].split_group_id);

    await repo.deleteTemplate(rows[0].id);
    expect((await repo.getTemplates()).filter((t) => t.title === 'Estudiar')).toEqual([]);
  });

  test('rutina base: solape con el día siguiente', async () => {
    const { repo } = setup();
    await expect(repo.saveTemplate({ ...input('Tarde', '23:00', '01:00'), weekday: 1 })).rejects.toThrow(
      'Se solapa con «Dormir» (00:30–09:00).',
    );
  });

  test('copiar el lunes al sábado sustituye el sábado', async () => {
    const { repo } = setup();
    await repo.copyTemplateDay(1, [6]);
    expect((await repo.getTemplates()).filter((t) => t.weekday === 6)).toHaveLength(10);
  });

  test('planificar la semana siguiente copiando la actual conserva sus eventos ya puestos', async () => {
    const { repo } = setup(SUN);
    await repo.ensureWeek(MON);
    await repo.addEvent(NEXT_MON, input('Médico', '10:00', '11:00'));
    await repo.planWeek(NEXT_MON, 'copy');
    const day = summary(await repo.getDay(NEXT_MON));
    expect(day.slice(2, 5)).toEqual(['09:30-10:00 Deporte', '10:00-11:00 Médico', '11:00-12:30 Programar / proyectos']);
    expect((await repo.getWeek(NEXT_MON))!.source).toBe('copy');
  });

  test('borrar una mitad de medianoche borra la otra; restaurar día devuelve la rutina', async () => {
    const { repo } = setup();
    await repo.ensureWeek(MON);
    await repo.addManual(MON, input('Peli', '23:00', '00:15'));
    const peli = (await repo.getDay(MON)).find((a) => a.title === 'Peli')!;
    await repo.deleteActivity(peli.id);
    expect((await repo.getDay(TUE)).find((a) => a.title === 'Peli')).toBeUndefined();

    const deporte = (await repo.getDay(TUE)).find((a) => a.title === 'Deporte')!;
    await repo.deleteActivity(deporte.id);
    await repo.restoreDay(TUE);
    expect((await repo.getDay(TUE)).find((a) => a.title === 'Deporte')).toBeDefined();
  });

  test('borrar la planificación de una semana futura; la actual no', async () => {
    const { repo } = setup(SUN);
    await repo.ensureWeek(MON);
    await repo.planWeek(NEXT_MON, 'copy');
    await repo.deleteWeek(NEXT_MON);
    expect(await repo.getWeek(NEXT_MON)).toBeNull();
    expect(await repo.getDay(NEXT_MON)).toEqual([]);
    await expect(repo.deleteWeek(MON)).rejects.toThrow('Solo se pueden borrar semanas futuras.');
  });
});

describe('repositorio con Google Calendar', () => {
  const gev = (event_id: string, date: string, start_time: string, end_time: string, calendar_id = 'charanga') => ({
    calendar_id,
    event_id,
    date,
    start_time,
    end_time,
    title: `Ensayo ${event_id}`,
    updated: '2026-11-01T00:00:00Z',
  });
  const cal = (calendar_id: string, enabled: boolean) => ({
    id: `id-${calendar_id}`,
    calendar_id,
    summary: calendar_id,
    color: null,
    enabled,
    category_id: CATEGORY_IDS.musica,
    kind: 'task' as const,
    notify: true,
    hidden: false,
  });

  function setupGoogle(events: ReturnType<typeof gev>[], today = MON) {
    const store = createMockStore({ events, calendars: [cal('charanga', true), cal('apagado', false)] });
    return { store, repo: createRepository(store, () => today) };
  }

  test('al generar la semana entran los eventos de Google de calendarios activos, recortando la rutina', async () => {
    const { repo } = setupGoogle([gev('a', TUE, '18:00', '19:00'), gev('b', TUE, '10:00', '11:00', 'apagado')]);
    await repo.ensureWeek(MON);
    const day = await repo.getDay(TUE);
    const g = day.filter((a) => a.external_id);
    expect(g.map((a) => `${a.start_time}-${a.end_time} ${a.title}`)).toEqual(['18:00-19:00 Ensayo a']);
    expect(g[0].category_id).toBe(CATEGORY_IDS.musica);
    expect(day.filter((a) => a.start_time < '19:00' && a.end_time > '18:00')).toHaveLength(1);
  });

  test('planificar la semana siguiente trae sus eventos de Google ya sincronizados', async () => {
    const { repo } = setupGoogle([gev('a', NEXT_MON, '18:00', '19:00')]);
    await repo.planWeek(NEXT_MON, 'base');
    expect((await repo.getDay(NEXT_MON)).filter((a) => a.external_id)).toHaveLength(1);
    // Replanificar no lo duplica
    await repo.planWeek(NEXT_MON, 'copy');
    expect((await repo.getDay(NEXT_MON)).filter((a) => a.external_id)).toHaveLength(1);
  });

  test('un evento manual que pisa uno de Google se recorta a su alrededor', async () => {
    const { repo } = setupGoogle([gev('a', TUE, '18:00', '19:00')]);
    await repo.ensureWeek(MON);
    await repo.addEvent(TUE, input('Dentista', '17:30', '19:30'));
    const ev = (await repo.getDay(TUE)).filter((a) => a.origin === 'event');
    expect(summary(ev)).toEqual(['17:30-18:00 Dentista', '18:00-19:00 Ensayo a', '19:00-19:30 Dentista']);
    await expect(repo.addEvent(TUE, input('Tapado', '18:15', '18:45'))).rejects.toThrow('Google Calendar');
  });

  test('editar un evento manual se comporta como añadirlo: recorta la rutina y cede ante Google', async () => {
    const { repo } = setupGoogle([gev('a', MON, '18:00', '19:00')]);
    await repo.ensureWeek(MON);
    await repo.addEvent(MON, input('Dentista', '10:00', '11:00'));
    let ev = (await repo.getDay(MON)).find((a) => a.title === 'Dentista')!;
    await repo.setNote(ev.id, 'Llevar informe');
    await repo.toggleDone(ev.id);

    // Moverlo encima del de Google: sin error, se recorta a su alrededor
    ev = (await repo.getDay(MON)).find((a) => a.title === 'Dentista')!;
    await repo.updateActivity(ev.id, input('Dentista', '17:30', '19:30'));
    const day = await repo.getDay(MON);
    expect(summary(day.filter((a) => a.origin === 'event'))).toEqual(['17:30-18:00 Dentista', '18:00-19:00 Ensayo a', '19:00-19:30 Dentista']);
    // Conserva hecho y nota, y nada se solapa
    expect(day.find((a) => a.title === 'Dentista')).toMatchObject({ done: true, note: 'Llevar informe' });
    const sorted = [...day].sort((x, y) => x.start_time.localeCompare(y.start_time));
    for (let i = 1; i < sorted.length; i++) expect(sorted[i].start_time >= sorted[i - 1].end_time).toBe(true);
    // El hueco que dejó (10:00–11:00) queda libre, como al borrar un evento
    expect(day.some((a) => a.start_time < '11:00' && a.end_time > '10:00')).toBe(false);
  });

  test('los eventos de Google no se editan ni se borran en la app, pero se marcan y se anotan', async () => {
    const { repo } = setupGoogle([gev('a', MON, '18:00', '19:00')]);
    await repo.ensureWeek(MON);
    const g = (await repo.getDay(MON)).find((a) => a.external_id)!;
    await expect(repo.updateActivity(g.id, input('Otro', '18:00', '19:00'))).rejects.toThrow('Google Calendar');
    await expect(repo.deleteActivity(g.id)).rejects.toThrow('Google Calendar');
    await repo.toggleDone(g.id);
    await repo.setNote(g.id, 'Traer partituras');
    expect((await repo.getDay(MON)).find((a) => a.id === g.id)).toMatchObject({ done: true, note: 'Traer partituras' });
  });

  test('los días pasados no se tocan', async () => {
    const { repo } = setupGoogle([gev('a', MON, '18:00', '19:00')], TUE);
    await repo.ensureWeek(MON);
    expect((await repo.getDay(MON)).filter((a) => a.external_id)).toHaveLength(0);
  });
});
