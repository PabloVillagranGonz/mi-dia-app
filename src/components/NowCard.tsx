// Tarjeta AHORA (lo único a todo color de Hoy) y tarjeta PRÓXIMA.

import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Category, DayActivity } from '@/data';
import type { NowState } from '@/domain/timeline';
import { formatDuration, toMinutes } from '@/domain/time';
import { colors, fonts, radius, spacing } from '@/theme';

function usePulse() {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1400, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1400, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return v;
}

interface NowProps {
  state: NowState<DayActivity>;
  categoryOf: (id: string | null) => Category | undefined;
  onPress?: (a: DayActivity) => void;
  onToggle?: (a: DayActivity) => void;
}

export function NowCard({ state, categoryOf, onPress, onToggle }: NowProps) {
  const pulse = usePulse();
  const a = state.current;

  if (!a) {
    return (
      <View style={[styles.card, styles.free]}>
        <Text style={[styles.kicker, { color: colors.textMuted }]}>AHORA</Text>
        <Text style={styles.title}>Tiempo libre</Text>
        <Text style={[styles.meta, { color: colors.textMuted }]}>
          {state.next && state.minutesToNext != null
            ? `Siguiente: ${state.next.title} en ${formatDuration(state.minutesToNext)}`
            : 'Nada más por hoy'}
        </Text>
      </View>
    );
  }

  const total = toMinutes(a.end_time) - toMinutes(a.start_time);
  const elapsed = Math.min(1, Math.max(0, 1 - state.minutesLeft / total));
  return (
    <Pressable onPress={() => onPress?.(a)} style={({ pressed }) => pressed && { opacity: 0.92 }}>
      <LinearGradient colors={colors.accentGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        <View style={styles.topRow}>
          <Animated.View style={[styles.liveDot, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }]} />
          <Text style={styles.kicker}>AHORA</Text>
          <Text style={styles.until}>hasta las {a.end_time}</Text>
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {a.title}
        </Text>
        <Text style={styles.meta}>
          {categoryOf(a.category_id)?.name ?? 'Sin categoría'} · quedan {formatDuration(state.minutesLeft)}
        </Text>
        <View style={styles.track}>
          <View style={[styles.elapsed, { width: `${elapsed * 100}%` }]} />
        </View>

        {a.kind === 'task' && onToggle ? (
          <Pressable
            onPress={() => onToggle(a)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.button, a.done && styles.buttonDone, pressed && { opacity: 0.8 }]}
          >
            {a.done ? <Ionicons name="checkmark-circle" size={20} color={colors.text} /> : null}
            <Text style={[styles.buttonText, a.done && { color: colors.text }]}>{a.done ? 'Hecha · desmarcar' : 'Marcar como hecha'}</Text>
          </Pressable>
        ) : null}
      </LinearGradient>
    </Pressable>
  );
}

export function NextCard({ state, onPress }: { state: NowState<DayActivity>; onPress?: (a: DayActivity) => void }) {
  const n = state.next;
  if (!n || !state.current) return null; // en un hueco, «Siguiente» ya va dentro de AHORA
  return (
    <Pressable onPress={() => onPress?.(n)} style={({ pressed }) => [styles.next, pressed && { opacity: 0.85 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.nextKicker}>
          Después{state.minutesToNext != null ? ` · en ${formatDuration(state.minutesToNext)}` : ''}
        </Text>
        <Text style={styles.nextTitle} numberOfLines={1}>
          {n.title}
        </Text>
      </View>
      <Text style={styles.nextTime}>{n.start_time}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: 20, gap: spacing.sm, overflow: 'hidden' },
  free: { backgroundColor: colors.card },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.text },
  kicker: { flex: 1, color: colors.text, fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.8 },
  until: { color: colors.text, fontFamily: fonts.medium, fontSize: 13 },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  meta: { color: colors.text, fontFamily: fonts.medium, fontSize: 14 },
  track: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden', marginTop: spacing.xs },
  elapsed: { height: '100%', borderRadius: 3, backgroundColor: colors.text },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.text,
    borderRadius: radius.pill,
    minHeight: 48,
    marginTop: spacing.sm,
  },
  buttonDone: { backgroundColor: 'rgba(255,255,255,0.2)' },
  buttonText: { color: colors.accentDark, fontFamily: fonts.bold, fontSize: 15 },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  nextKicker: { color: colors.textMuted, fontFamily: fonts.medium, fontSize: 13 },
  nextTitle: { color: colors.text, fontFamily: fonts.semibold, fontSize: 16 },
  nextTime: { color: colors.text, fontFamily: fonts.bold, fontSize: 16 },
});
