// Anillo de progreso con algo en el centro (cifra, día, ✓…).

import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { progressLabel, type Progress } from '@/domain/progress';
import { colors, fonts, radius, spacing } from '@/theme';

interface Props {
  /** 0–1 */
  ratio: number;
  size: number;
  stroke?: number;
  trackColor?: string;
  /** Para lectores de pantalla. */
  label?: string;
  children?: ReactNode;
}

export function ProgressRing({ ratio, size, stroke = 5, trackColor = colors.cardRaised, label, children }: Props) {
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const circle = { cx: size / 2, cy: size / 2, r, strokeWidth: stroke, fill: 'none' };
  return (
    <View style={[styles.box, { width: size, height: size }]} accessible={!!label} accessibilityLabel={label}>
      <Svg width={size} height={size} style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Circle {...circle} stroke={trackColor} />
        {ratio > 0 ? (
          <Circle {...circle} stroke={colors.accent} strokeLinecap="round" strokeDasharray={[length, length]} strokeDashoffset={length * (1 - ratio)} />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

/** Tarjeta de progreso de un día: «3 de 8 tareas hechas» y el anillo. */
export function ProgressCard({ progress }: { progress: Progress }) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{progressLabel(progress)}</Text>
      <ProgressRing ratio={progress.ratio} size={52}>
        <Text style={styles.percent}>{Math.round(progress.ratio * 100)}%</Text>
      </ProgressRing>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  label: { flex: 1, color: colors.text, fontFamily: fonts.semibold, fontSize: 16 },
  percent: { color: colors.text, fontFamily: fonts.bold, fontSize: 12 },
  box: { alignItems: 'center', justifyContent: 'center' },
});
