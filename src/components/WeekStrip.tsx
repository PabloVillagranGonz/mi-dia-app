// Tira de la semana en Hoy: ✓ si se completó el día, anillo con lo hecho si quedó a medias,
// contorno discontinuo si no tiene tareas, y hoy con el contorno naranja. Tocar un día lo abre.

import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ISODate } from '@/data';
import { progressLabel, type Progress } from '@/domain/progress';
import { compareDates, formatLongDate, weekdayOf, weekdayShort } from '@/domain/time';
import { colors, fonts } from '@/theme';
import { ProgressRing } from './ProgressRing';

const SIZE = 38;

interface Props {
  days: { date: ISODate; progress: Progress }[];
  today: ISODate;
  /** Aún sin datos: solo los números, para no dar por libre un día que no lo es. */
  loaded: boolean;
  onPress: (date: ISODate) => void;
}

export function WeekStrip({ days, today, loaded, onPress }: Props) {
  return (
    <View style={styles.row}>
      {days.map(({ date, progress: p }) => {
        const isToday = date === today;
        const isPast = compareDates(date, today) < 0;
        const complete = p.total > 0 && p.done === p.total;
        const free = loaded && !p.total;
        return (
          <Pressable
            key={date}
            onPress={() => onPress(date)}
            accessibilityRole="button"
            accessibilityLabel={`${formatLongDate(date)}: ${p.total ? progressLabel(p) : 'sin tareas'}`}
            style={({ pressed }) => [styles.day, pressed && { opacity: 0.6 }]}
          >
            <Text style={[styles.letter, isToday && { color: colors.accent }]}>{weekdayShort(weekdayOf(date))}</Text>
            {complete ? (
              <View style={[styles.circle, { backgroundColor: colors.accent }]}>
                <Ionicons name="checkmark" size={20} color={colors.text} />
              </View>
            ) : isToday ? (
              <View style={[styles.circle, styles.today]}>
                <Text style={styles.number}>{Number(date.slice(8))}</Text>
              </View>
            ) : free ? (
              <View style={[styles.circle, styles.free]}>
                <Text style={[styles.number, { color: colors.textFaint }]}>{Number(date.slice(8))}</Text>
              </View>
            ) : isPast ? (
              <ProgressRing ratio={p.ratio} size={SIZE} stroke={3}>
                <Text style={[styles.number, { color: colors.textMuted }]}>{Number(date.slice(8))}</Text>
              </ProgressRing>
            ) : (
              <View style={[styles.circle, { backgroundColor: colors.card }]}>
                <Text style={styles.number}>{Number(date.slice(8))}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 6, minWidth: 44 },
  letter: { color: colors.textMuted, fontFamily: fonts.semibold, fontSize: 12 },
  circle: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 2, borderColor: colors.accent },
  free: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.free },
  number: { color: colors.text, fontFamily: fonts.semibold, fontSize: 14 },
});
