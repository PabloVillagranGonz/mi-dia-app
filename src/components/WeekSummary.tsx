// Resumen de Semana: progreso con una columna por día, y horas de tareas por categoría.

import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Category, DayActivity, ISODate } from '@/data';
import { progressOf } from '@/domain/progress';
import { formatDuration, formatLongDate, weekDates, weekdayOf, weekdayShort } from '@/domain/time';
import { categoryHours } from '@/domain/weekSummary';
import { colors, fonts, radius, spacing } from '@/theme';
import { ProgressRing } from './ProgressRing';

const COLUMN_HEIGHT = 56;

interface Props {
  weekStart: ISODate;
  today: ISODate;
  activities: DayActivity[];
  onPressDay: (date: ISODate) => void;
}

export function WeekSummary({ weekStart, today, activities, onPressDay }: Props) {
  const p = progressOf(activities);
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.big}>{p.total ? `${p.done} de ${p.total}` : 'Sin tareas'}</Text>
          <Text style={styles.hint}>{p.total ? 'tareas hechas' : 'esta semana'}</Text>
        </View>
        {p.total ? (
          <ProgressRing ratio={p.ratio} size={68} stroke={7}>
            <Text style={styles.percent}>{Math.round(p.ratio * 100)}%</Text>
          </ProgressRing>
        ) : null}
      </View>
      <View style={styles.columns}>
        {weekDates(weekStart).map((date) => {
          const d = progressOf(activities.filter((a) => a.date === date));
          const isToday = date === today;
          return (
            <Pressable
              key={date}
              onPress={() => onPressDay(date)}
              accessibilityRole="button"
              accessibilityLabel={`${formatLongDate(date)}: ${d.total ? `${d.done} de ${d.total} tareas hechas` : 'sin tareas'}`}
              style={({ pressed }) => [styles.column, pressed && { opacity: 0.6 }]}
            >
              <View style={[styles.track, !d.total && styles.trackEmpty]}>
                <View style={[styles.fill, { height: `${d.ratio * 100}%` }]}>
                  {d.ratio === 1 ? <Ionicons name="checkmark" size={20} color={colors.text} /> : null}
                </View>
              </View>
              <Text style={[styles.letter, isToday && { color: colors.accent }]}>{weekdayShort(weekdayOf(date))}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function CategoryHoursCard({
  activities,
  categoryOf,
}: {
  activities: DayActivity[];
  categoryOf: (id: string | null) => Category | undefined;
}) {
  const hours = categoryHours(activities);
  if (!hours.length) return null;
  const max = hours[0].planned;
  return (
    <View style={styles.card}>
      <View style={styles.hoursHead}>
        <Text style={styles.title}>Horas por categoría</Text>
        <Text style={styles.hint}>hechas / previstas</Text>
      </View>
      {hours.map((h) => {
        const cat = categoryOf(h.category_id);
        const color = cat?.color ?? colors.textMuted;
        return (
          <View key={h.category_id ?? 'none'} style={{ gap: 6 }}>
            <View style={styles.hoursRow}>
              <Text style={styles.category} numberOfLines={1}>
                {cat?.name ?? 'Sin categoría'}
              </Text>
              <Text style={styles.hint}>
                <Text style={styles.done}>{h.done ? formatDuration(h.done) : '0 h'}</Text> / {formatDuration(h.planned)}
              </Text>
            </View>
            {/* Largo: lo previsto frente a la categoría mayor. Relleno: lo hecho. */}
            <View style={[styles.bar, { width: `${(h.planned / max) * 100}%`, backgroundColor: `${color}40` }]}>
              <View style={{ height: '100%', width: `${(h.done / h.planned) * 100}%`, backgroundColor: color }} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  big: { color: colors.text, fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  percent: { color: colors.text, fontFamily: fonts.bold, fontSize: 16 },
  columns: { flexDirection: 'row', gap: spacing.sm },
  column: { flex: 1, gap: 6, alignItems: 'center' },
  track: {
    alignSelf: 'stretch',
    height: COLUMN_HEIGHT,
    borderRadius: 12,
    backgroundColor: colors.cardRaised,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  trackEmpty: { backgroundColor: 'transparent', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.free },
  fill: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  letter: { color: colors.textMuted, fontFamily: fonts.display, fontSize: 13 },
  hoursHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { color: colors.text, fontFamily: fonts.display, fontSize: 17 },
  hint: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13 },
  hoursRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md },
  category: { flex: 1, color: colors.text, fontFamily: fonts.medium, fontSize: 14 },
  done: { color: colors.text, fontFamily: fonts.semibold },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
});
