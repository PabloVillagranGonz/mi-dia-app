// Rutina base (captura 03): pestañas L M X J V S D, lista del día, crear/editar/borrar, arrastrar tareas y «Copiar este día a…».

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CategoryDot } from '@/components/CategoryChip';
import { DayBand } from '@/components/DayBand';
import { DragList } from '@/components/DragList';
import { PrimaryButton, SecondaryButton } from '@/components/form';
import { CopyDaySheet, TemplateSheet, type TemplateTarget } from '@/components/TemplateSheet';
import { errorMessage, repo, type HHMM, type TemplateActivity, type Weekday } from '@/data';
import { localNow } from '@/domain/clock';
import { DAY_MINUTES, formatDuration, fromMinutes, toMinutes, weekdayName, weekdayOf, weekdayShort } from '@/domain/time';
import type { Gap } from '@/domain/timeline';
import { awakeWindow, categoryHours } from '@/domain/weekSummary';
import { useCategories } from '@/hooks/useCategories';
import { useRepoQuery } from '@/hooks/useRepoQuery';
import { colors, fonts, radius, spacing } from '@/theme';

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

const taskCount = (n: number) => (n === 1 ? '1 tarea' : `${n} tareas`);

export default function RutinaScreen() {
  const [weekday, setWeekday] = useState<Weekday>(() => weekdayOf(localNow().date));
  const [target, setTarget] = useState<TemplateTarget | null>(null);
  const [copyFrom, setCopyFrom] = useState<Weekday | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  // Se ha arrastrado algo y falta decidir si va también a esta semana: se pregunta una vez, al terminar
  const [unapplied, setUnapplied] = useState(false);
  const [applying, setApplying] = useState(false);

  const { categories, categoryOf } = useCategories();
  const q = useRepoQuery(() => repo.getTemplates(), 'templates');
  const all = q.data ?? [];
  // Misma referencia mientras no lleguen datos nuevos: DragList la usa para saber si ya se guardó
  const ofDay = useMemo(() => (q.data ?? []).filter((t) => t.weekday === weekday), [q.data, weekday]);

  const hours = categoryHours(ofDay);

  /** Toca un hueco: actividad nueva ahí, de una hora como mucho. */
  function fillGap(gap: Gap) {
    const start = toMinutes(gap.start_time);
    const end = Math.min(start + 60, toMinutes(gap.end_time)) % DAY_MINUTES;
    setTarget({ mode: 'create', weekday, start: gap.start_time, end: fromMinutes(end) });
  }

  async function move(t: TemplateActivity, before: HHMM | null): Promise<boolean> {
    setError(null);
    try {
      await repo.moveTemplate(t.id, before);
      setUnapplied(true);
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    }
  }

  async function applyToWeek() {
    setError(null);
    setApplying(true);
    try {
      await repo.applyTemplateToCurrentWeek();
      setUnapplied(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setApplying(false);
    }
  }

  function selectDay(w: Weekday) {
    setError(null);
    setWeekday(w);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} scrollEnabled={Platform.OS === 'web' || !dragging}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.kicker}>TU SEMANA TIPO</Text>
              <Text style={styles.title}>Rutina</Text>
            </View>
            <Pressable onPress={() => router.push('/categorias')} style={styles.catBtn} hitSlop={8} accessibilityLabel="Categorías">
              <Ionicons name="pricetags-outline" size={20} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.days}>
            {WEEKDAYS.map((w) => {
              const active = w === weekday;
              const tasks = all.filter((t) => t.weekday === w && t.kind === 'task').length;
              return (
                <Pressable
                  key={w}
                  onPress={() => selectDay(w)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${weekdayName(w)}: ${tasks ? taskCount(tasks) : 'sin tareas'}`}
                  style={({ pressed }) => [styles.day, pressed && { opacity: 0.6 }]}
                >
                  <Text style={[styles.dayLetter, active && { color: colors.accent }]}>{weekdayShort(w)}</Text>
                  <View style={[styles.circle, !!q.data && !tasks && styles.circleFree, active && styles.circleOn]}>
                    <Text style={[styles.dayCount, !tasks && !active && { color: colors.textFaint }]}>{q.data ? tasks || '–' : ''}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.summary}>
            <View style={styles.summaryHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.dayName}>{weekdayName(weekday)[0].toUpperCase() + weekdayName(weekday).slice(1)}</Text>
                <Text style={styles.meta}>
                  {hours.length
                    ? `${taskCount(ofDay.filter((t) => t.kind === 'task').length)} · ${formatDuration(hours.reduce((n, h) => n + h.planned, 0))}`
                    : 'Sin tareas'}
                </Text>
              </View>
              {ofDay.length ? (
                <Pressable
                  onPress={() => setCopyFrom(weekday)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.copyBtn, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="copy-outline" size={16} color={colors.text} />
                  <Text style={styles.copyText}>Copiar a…</Text>
                </Pressable>
              ) : null}
            </View>
            {hours.length ? (
              <>
                <DayBand activities={ofDay} window={awakeWindow(all)} categoryOf={categoryOf} height={14} />
                <View style={styles.legend}>
                  {hours.map((h) => (
                    <View key={h.category_id ?? 'none'} style={styles.legendItem}>
                      <CategoryDot color={categoryOf(h.category_id)?.color ?? colors.textMuted} />
                      <Text style={styles.meta}>
                        {categoryOf(h.category_id)?.name ?? 'Sin categoría'} <Text style={styles.legendHours}>{formatDuration(h.planned)}</Text>
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </View>

          {(error && !unapplied) || q.error ? <Text style={styles.error}>{error ?? q.error}</Text> : null}

          {ofDay.length === 0 && !q.loading ? (
            <Pressable
              onPress={() => setTarget({ mode: 'create', weekday })}
              style={({ pressed }) => [styles.empty, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="add" size={26} color={colors.accent} />
              <Text style={styles.emptyTitle}>Día libre</Text>
              <Text style={[styles.meta, { textAlign: 'center' }]}>Toca para añadir una actividad. Para repetir otro día, ábrelo y pulsa «Copiar a…».</Text>
            </Pressable>
          ) : (
            <View style={styles.list}>
              <DragList
                key={weekday}
                activities={ofDay}
                onMove={move}
                onDragChange={setDragging}
                renderGap={(gap, dim) => (
                  <Pressable
                    onPress={() => fillGap(gap)}
                    accessibilityRole="button"
                    accessibilityLabel={`Añadir actividad de ${gap.start_time} a ${gap.end_time}`}
                    style={({ pressed }) => [styles.gap, (dim || pressed) && { opacity: 0.35 }]}
                  >
                    <Ionicons name="add" size={16} color={colors.textMuted} />
                    <Text style={[styles.gapText, { flex: 1 }]}>
                      Libre de {gap.start_time} a {gap.end_time}
                    </Text>
                    <Text style={styles.gapText}>{formatDuration(toMinutes(gap.end_time) - toMinutes(gap.start_time))}</Text>
                  </Pressable>
                )}
                renderActivity={(t, { start_time, end_time, lifted, noRoom, pressProps }) => {
                  const cat = categoryOf(t.category_id);
                  // Las fijas son el marco del día: en pequeño, para que destaquen las tareas
                  if (t.kind === 'fixed') {
                    return (
                      <Pressable
                        onPress={() => setTarget({ mode: 'edit', template: t })}
                        style={({ pressed }) => [styles.fixed, pressed && { opacity: 0.6 }]}
                      >
                        <Text style={styles.fixedTime}>{start_time}</Text>
                        <View style={[styles.bar, { backgroundColor: colors.free }]} />
                        <Text style={styles.fixedTitle} numberOfLines={1}>
                          {t.title}
                        </Text>
                        {t.split_group_id ? <Ionicons name="moon-outline" size={13} color={colors.textFaint} /> : null}
                        <Text style={styles.fixedTime}>hasta {end_time}</Text>
                      </Pressable>
                    );
                  }
                  return (
                    <Pressable
                      onPress={() => setTarget({ mode: 'edit', template: t })}
                      {...pressProps}
                      style={({ pressed }) => [
                        styles.card,
                        pressed && !lifted && { opacity: 0.85 },
                        lifted && styles.lifted,
                        noRoom && { borderColor: colors.danger },
                      ]}
                    >
                      <View style={styles.times}>
                        <Text style={styles.start}>{start_time}</Text>
                        <Text style={styles.end}>{end_time}</Text>
                      </View>
                      <View style={[styles.bar, { backgroundColor: cat?.color ?? colors.textMuted }]} />
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                          {t.title}
                        </Text>
                        <View style={styles.metaRow}>
                          <CategoryDot color={cat?.color ?? colors.textMuted} />
                          {noRoom ? (
                            <Text style={[styles.meta, { color: colors.danger }]}>No cabe aquí</Text>
                          ) : (
                            <Text style={styles.meta}>
                              {cat?.name ?? 'Sin categoría'} · {formatDuration(toMinutes(end_time) - toMinutes(start_time))}
                            </Text>
                          )}
                          {t.split_group_id ? <Ionicons name="moon-outline" size={12} color={colors.textMuted} /> : null}
                        </View>
                      </View>
                      {/* Lo normal es que avise: solo se marca la que no */}
                      {!t.notify ? (
                        <Ionicons name="notifications-off-outline" size={17} color={colors.textMuted} accessibilityLabel="Sin aviso" />
                      ) : null}
                      <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
                    </Pressable>
                  );
                }}
              />
            </View>
          )}

          {hours.length ? <Text style={styles.tip}>Mantén pulsada una tarea para moverla</Text> : null}
        </ScrollView>

        <Pressable
          onPress={() => setTarget({ mode: 'create', weekday })}
          accessibilityRole="button"
          accessibilityLabel="Añadir actividad"
          style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="add" size={30} color={colors.text} />
        </Pressable>
      </View>

      {unapplied ? (
        <View style={styles.notice}>
          <View>
            <Text style={styles.noticeTitle}>Rutina guardada</Text>
            <Text style={styles.noticeText}>
              Cuando termines de mover: ¿aplicar también a los días que quedan de esta semana? (Hoy no se toca.)
            </Text>
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton title="También el resto de esta semana" onPress={applyToWeek} disabled={applying || dragging} />
          <SecondaryButton title="Solo próximas semanas" onPress={() => setUnapplied(false)} />
        </View>
      ) : null}

      <TemplateSheet target={target} categories={categories} onClose={() => setTarget(null)} onAnswered={() => setUnapplied(false)} />
      <CopyDaySheet from={copyFrom} onClose={() => setCopyFrom(null)} onAnswered={() => setUnapplied(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 104, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  kicker: { color: colors.textMuted, fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.6 },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: 30, lineHeight: 38, letterSpacing: -0.8 },
  catBtn: { backgroundColor: colors.card, borderRadius: radius.pill, padding: spacing.md },
  days: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: spacing.xs },
  day: { alignItems: 'center', gap: 6, minWidth: 44 },
  dayLetter: { color: colors.textMuted, fontFamily: fonts.semibold, fontSize: 12 },
  circle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  circleFree: { backgroundColor: 'transparent', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.free },
  circleOn: { backgroundColor: colors.accent, borderWidth: 0 },
  dayCount: { color: colors.text, fontFamily: fonts.semibold, fontSize: 14 },
  summary: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md, marginBottom: spacing.sm },
  summaryHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dayName: { color: colors.text, fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.6 },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.cardRaised,
    borderRadius: radius.pill,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  copyText: { color: colors.text, fontFamily: fonts.semibold, fontSize: 14 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendHours: { color: colors.text, fontFamily: fonts.semibold },
  error: { color: colors.danger, fontFamily: fonts.medium, fontSize: 14 },
  empty: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.free,
    borderRadius: radius.md,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.xs,
  },
  emptyTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 18 },
  notice: {
    gap: spacing.sm,
    margin: spacing.md,
    marginTop: 0,
    padding: spacing.md,
    backgroundColor: colors.card,
    borderColor: colors.accent,
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  noticeTitle: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  noticeText: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13 },
  list: { marginBottom: -spacing.sm }, // cada fila ya lleva su margen
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.card,
    padding: spacing.md,
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  lifted: {
    backgroundColor: colors.cardRaised,
    borderColor: colors.accent,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  times: { width: 48, alignItems: 'center' },
  start: { color: colors.text, fontFamily: fonts.display, fontSize: 15, lineHeight: 18 },
  end: { color: colors.textFaint, fontFamily: fonts.displaySemi, fontSize: 12 },
  bar: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  cardTitle: { color: colors.text, fontFamily: fonts.semibold, fontSize: 16 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13 },
  fixed: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, minHeight: 36, marginBottom: spacing.sm },
  fixedTime: { minWidth: 48, color: colors.textFaint, fontFamily: fonts.medium, fontSize: 13, textAlign: 'center' },
  fixedTitle: { flex: 1, color: colors.textMuted, fontFamily: fonts.medium, fontSize: 14 },
  gap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.free,
    borderRadius: radius.md,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  gapText: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13 },
  tip: { color: colors.textFaint, fontFamily: fonts.regular, fontSize: 13, textAlign: 'center', marginTop: spacing.md },
  fab: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing.xl,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
});
