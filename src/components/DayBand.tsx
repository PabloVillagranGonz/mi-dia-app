// Franja de un día: lo que ocupa cada actividad en las horas despierto. Las fijas, en gris, para
// que destaque lo que cambia de un día a otro.

import { StyleSheet, View } from 'react-native';

import type { Category, DayActivity } from '@/data';
import type { Range } from '@/domain/intervals';
import { isNight, placeIn } from '@/domain/weekSummary';
import { colors } from '@/theme';

type Act = Pick<DayActivity, 'id' | 'start_time' | 'end_time' | 'kind' | 'category_id' | 'split_group_id'> &
  Partial<Pick<DayActivity, 'origin' | 'done'>>;

interface Props {
  activities: readonly Act[];
  window: Range;
  categoryOf: (id: string | null) => Category | undefined;
  height?: number;
}

export function DayBand({ activities, window, categoryOf, height = 10 }: Props) {
  return (
    <View style={[styles.band, { height, borderRadius: height / 2 }]}>
      {activities.map((a) => {
        const at = isNight(a) ? null : placeIn(window, a);
        if (!at) return null;
        return (
          <View
            key={a.id}
            style={[
              styles.segment,
              { left: `${at.left * 100}%`, width: `${at.width * 100}%` },
              a.kind === 'fixed' && a.origin !== 'event'
                ? { backgroundColor: colors.free }
                : { backgroundColor: categoryOf(a.category_id)?.color ?? colors.textMuted, opacity: a.done ? 0.35 : 1 },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.cardRaised, overflow: 'hidden' },
  segment: { position: 'absolute', top: 0, bottom: 0, borderRightWidth: 1, borderRightColor: colors.card },
});
