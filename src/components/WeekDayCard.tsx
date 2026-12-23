// Fila de un día en Semana y Planificar. Pasados y libres, en una línea con su resultado; los que
// vienen, con franja de horas despierto, eventos y tareas por su nombre; hoy, además, lo que queda.

import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Category, DayActivity, ISODate } from '@/data';
import type { Range } from '@/domain/intervals';
import { progressOf } from '@/domain/progress';
import { formatShortDate, toMinutes, weekdayName, weekdayOf } from '@/domain/time';
import { dayDigest, isNight, placeIn } from '@/domain/weekSummary';
import { colors, fonts, radius, spacing } from '@/theme';

const MAX_UPCOMING = 4;

interface Props {
  date: ISODate;
  activities: DayActivity[];
  categoryOf: (id: string | null) => Category | undefined;
  /** Franja común a toda la semana (`awakeWindow`). */
  window: Range;
  isToday: boolean;
  isPast: boolean;
  /** Minutos actuales, si es hoy. */
  nowMinutes?: number | null;
  onPress: () => void;
}

export function WeekDayCard({ date, activities, categoryOf, window, isToday, isPast, nowMinutes = null, onPress }: Props) {
  const p = progressOf(activities);
  const digest = dayDigest(activities, isToday ? nowMinutes : null);
  const name = weekdayName(weekdayOf(date));
  const compact = !isToday && (isPast || !activities.length);
  const complete = p.total > 0 && p.done === p.total;
  const count = p.total ? (isPast || isToday || p.done ? `${p.done}/${p.total}` : `${p.total} ${p.total === 1 ? 'tarea' : 'tareas'}`) : activities.length ? 'Sin tareas' : 'Libre';
  const colorOf = (a: DayActivity) => categoryOf(a.category_id)?.color ?? colors.textMuted;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, compact && styles.compact, isToday && styles.today, pressed && { opacity: 0.8 }]}
    >
      <View style={styles.head}>
        <Text style={[styles.day, compact && styles.dayCompact, isToday && { color: colors.accent }]}>
          {name[0].toUpperCase() + name.slice(1)}
        </Text>
        <Text style={styles.date}>{isToday ? `Hoy · ${formatShortDate(date)}` : formatShortDate(date)}</Text>
        {complete ? <Ionicons name="checkmark-circle" size={16} color={colors.success} /> : null}
        <Text style={[styles.count, (compact || !p.total) && { color: colors.textMuted }]}>{count}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
      </View>

      {!compact && activities.length ? (
        <View style={styles.strip}>
          {activities.map((a) => {
            const at = isNight(a) ? null : placeIn(window, a);
            if (!at) return null;
            return (
              <View
                key={a.id}
                style={[
                  styles.segment,
                  { left: `${at.left * 100}%`, width: `${at.width * 100}%` },
                  // Las fijas, en gris: que destaque lo que cambia de un día a otro
                  a.kind === 'fixed' && a.origin !== 'event'
                    ? { backgroundColor: colors.free }
                    : { backgroundColor: colorOf(a), opacity: a.done ? 0.35 : 1 },
                ]}
              />
            );
          })}
        </View>
      ) : null}

      {digest.events.map((a) => (
        <View key={a.id} style={[styles.event, isPast && { opacity: 0.6 }]}>
          <View style={[styles.eventBar, { backgroundColor: colorOf(a) }]} />
          <Text style={styles.eventTitle} numberOfLines={1}>
            {a.title}
          </Text>
          <Text style={styles.eventTime}>
            {a.start_time}–{a.end_time}
          </Text>
        </View>
      ))}

      {!compact && !isToday && digest.taskTitles.length ? (
        <Text style={styles.titles} numberOfLines={2}>
          {digest.taskTitles.join(' · ')}
        </Text>
      ) : null}

      {isToday && p.total ? <Today digest={digest} nowMinutes={nowMinutes} colorOf={colorOf} /> : null}
    </Pressable>
  );
}

function Today({
  digest,
  nowMinutes,
  colorOf,
}: {
  digest: ReturnType<typeof dayDigest<DayActivity>>;
  nowMinutes: number | null;
  colorOf: (a: DayActivity) => string;
}) {
  // Los eventos ya salen arriba con su nombre
  const left = digest.upcoming.filter((a) => a.origin !== 'event');
  // «y 1 más» ocuparía lo mismo que enseñarla
  const shown = left.length === MAX_UPCOMING + 1 ? left : left.slice(0, MAX_UPCOMING);
  const more = left.length - shown.length;
  const notes = [
    more > 0 ? `y ${more} más` : null,
    digest.missed ? `${digest.missed} sin marcar de antes` : null,
    !digest.upcoming.length && !digest.missed ? 'Todo hecho por hoy' : null,
  ].filter(Boolean);
  return (
    <View style={styles.left}>
      {left.length ? <Text style={styles.leftLabel}>TE QUEDA</Text> : null}
      {shown.map((a) => {
        const isNow = nowMinutes != null && toMinutes(a.start_time) <= nowMinutes;
        return (
          <View key={a.id} style={styles.leftRow}>
            <Text style={[styles.leftTime, isNow && { color: colors.accent }]}>{isNow ? 'Ahora' : a.start_time}</Text>
            <View style={[styles.dot, { backgroundColor: colorOf(a) }]} />
            <Text style={styles.leftTitle} numberOfLines={1}>
              {a.title}
            </Text>
          </View>
        );
      })}
      {notes.length ? <Text style={styles.titles}>{notes.join(' · ')}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  compact: { backgroundColor: 'transparent' },
  today: { borderColor: colors.accent },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  day: { color: colors.text, fontFamily: fonts.display, fontSize: 22, lineHeight: 24 },
  dayCompact: { color: colors.textMuted, fontSize: 18 },
  date: { flex: 1, color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13 },
  count: { color: colors.text, fontFamily: fonts.semibold, fontSize: 14 },
  strip: { height: 10, borderRadius: 5, backgroundColor: colors.cardRaised, overflow: 'hidden' },
  segment: { position: 'absolute', top: 0, bottom: 0, borderRightWidth: 1, borderRightColor: colors.card },
  event: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.cardRaised,
    borderRadius: radius.sm,
    paddingVertical: 6,
    paddingRight: spacing.sm,
    overflow: 'hidden',
  },
  eventBar: { width: 3, alignSelf: 'stretch', marginVertical: -6 },
  eventTitle: { flex: 1, color: colors.text, fontFamily: fonts.semibold, fontSize: 14 },
  eventTime: { color: colors.text, fontFamily: fonts.displaySemi, fontSize: 15 },
  titles: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  left: { gap: 6 },
  leftLabel: { color: colors.textMuted, fontFamily: fonts.displaySemi, fontSize: 12, letterSpacing: 1.2 },
  leftRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  leftTime: { width: 44, color: colors.text, fontFamily: fonts.displaySemi, fontSize: 15 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  leftTitle: { flex: 1, color: colors.text, fontFamily: fonts.medium, fontSize: 14 },
});
