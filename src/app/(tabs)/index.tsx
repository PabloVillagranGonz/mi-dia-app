import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActivitySheet, type SheetTarget } from '@/components/ActivitySheet';
import { NextCard, NowCard } from '@/components/NowCard';
import { ProgressRing } from '@/components/ProgressRing';
import { Timeline } from '@/components/Timeline';
import { WeekStrip } from '@/components/WeekStrip';
import { errorMessage, repo, type Category, type DayActivity } from '@/data';
import { greeting } from '@/domain/clock';
import { progressLabel, progressOf } from '@/domain/progress';
import { addDays, formatLongDate, fromMinutes, weekDates, weekStartOf, weekdayOf } from '@/domain/time';
import { nowState } from '@/domain/timeline';
import { useNow } from '@/hooks/useNow';
import { useRepoQuery } from '@/hooks/useRepoQuery';
import { OfflineBanner } from '@/components/OfflineBanner';
import { colors, fonts, radius, spacing } from '@/theme';

export default function HoyScreen() {
  const now = useNow();
  const today = now.date;
  const tomorrow = addDays(today, 1);
  const yesterday = addDays(today, -1);
  const nowMinutes = now.minutes + now.seconds / 60;

  const acts = useRepoQuery(() => repo.getRange(yesterday, tomorrow), `hoy:${today}`);
  const weekStart = weekStartOf(today);
  const week = useRepoQuery(() => repo.getRange(weekStart, addDays(weekStart, 6)), `tira:${weekStart}`);
  const cats = useRepoQuery(() => repo.getCategories(), 'categories');
  const isSunday = weekdayOf(today) === 7;
  const nextWeekStart = addDays(weekStart, 7);
  const nextWeek = useRepoQuery(() => (isSunday ? repo.getWeek(nextWeekStart) : Promise.resolve(null)), `next:${nextWeekStart}:${isSunday}`);

  const [target, setTarget] = useState<SheetTarget | null>(null);
  const [dayError, setDayError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const catMap = useMemo(() => new Map((cats.data ?? []).map((c) => [c.id, c])), [cats.data]);
  const categoryOf = (id: string | null): Category | undefined => (id ? catMap.get(id) : undefined);

  const todays = useMemo(() => (acts.data ?? []).filter((a) => a.date === today), [acts.data, today]);
  const tomorrowFirst = useMemo(
    () => (acts.data ?? []).filter((a) => a.date === tomorrow).sort((a, b) => a.start_time.localeCompare(b.start_time))[0] ?? null,
    [acts.data, tomorrow],
  );
  const state = nowState(todays, nowMinutes, tomorrowFirst);
  const progress = progressOf(todays);
  const ofYesterday = progressOf((acts.data ?? []).filter((a) => a.date === yesterday));
  const pendingYesterday = ofYesterday.total - ofYesterday.done;

  async function act(fn: () => Promise<void>): Promise<boolean> {
    setDayError(null);
    try {
      await fn();
      return true;
    } catch (e) {
      setDayError(errorMessage(e));
      return false;
    }
  }

  function openCreate() {
    const s = Math.min(Math.ceil(now.minutes / 5) * 5, 23 * 60 + 55);
    setTarget({ mode: 'create', date: today, start: fromMinutes(s), end: fromMinutes((s + 60) % (24 * 60)) });
  }

  if (acts.loading && !acts.data) {
    return (
      <View style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        scrollEnabled={Platform.OS === 'web' || !dragging}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => (acts.refresh(), cats.refresh(), week.refresh())} tintColor={colors.accent} />}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.date}>{formatLongDate(today).toUpperCase()}</Text>
            <Text style={styles.greeting}>{greeting(now.minutes)}</Text>
          </View>
          {progress.total ? (
            <ProgressRing ratio={progress.ratio} size={52} label={progressLabel(progress)}>
              <Text style={styles.ringText}>
                {progress.done}/{progress.total}
              </Text>
            </ProgressRing>
          ) : null}
        </View>

        {acts.error ? <Text style={styles.error}>{acts.error}</Text> : null}
        <OfflineBanner />

        <WeekStrip
          days={weekDates(weekStart).map((date) => {
            const p = progressOf((week.data ?? []).filter((x) => x.date === date));
            return { date, progress: p };
          })}
          today={today}
          loaded={!!week.data}
          onPress={(date) => router.push({ pathname: '/dia/[date]', params: { date } })}
        />

        <NowCard
          state={state}
          categoryOf={categoryOf}
          onPress={(a) => setTarget({ mode: 'edit', activity: a })}
          onToggle={(a) => act(() => repo.toggleDone(a.id))}
        />
        {dayError ? <Text style={styles.error}>{dayError}</Text> : null}
        <NextCard state={state} onPress={(a) => setTarget({ mode: 'edit', activity: a })} />

        {isSunday && nextWeek.data === null && !nextWeek.loading ? (
          <Pressable style={styles.banner} onPress={() => router.push('/planificar')}>
            <Ionicons name="calendar" size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle}>Planifica tu semana</Text>
              <Text style={styles.bannerText}>La semana que viene aún no está planificada.</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}

        {pendingYesterday > 0 ? (
          <Pressable style={styles.yesterday} onPress={() => router.push({ pathname: '/dia/[date]', params: { date: yesterday } })}>
            <Ionicons name="checkmark-circle-outline" size={20} color={colors.textMuted} />
            <Text style={styles.yesterdayText}>
              {pendingYesterday === 1 ? 'Ayer te quedó 1 tarea sin marcar' : `Ayer te quedaron ${pendingYesterday} tareas sin marcar`}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}

        <Text style={styles.section}>Tu día</Text>

        <View>
          <Timeline
            activities={todays}
            categoryOf={categoryOf}
            nowMinutes={nowMinutes}
            canCheck
            onPress={(a) => setTarget({ mode: 'edit', activity: a })}
            onToggle={(a: DayActivity) => act(() => repo.toggleDone(a.id))}
            onMove={(a, before) => act(() => repo.moveActivity(a.id, before))}
            onDragChange={setDragging}
          />
        </View>
      </ScrollView>

      <Pressable style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]} onPress={openCreate}>
        <Ionicons name="add" size={30} color={colors.text} />
      </Pressable>

      <ActivitySheet target={target} categories={cats.data ?? []} canCheck onClose={() => setTarget(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, paddingBottom: 120, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  date: { color: colors.textMuted, fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.6 },
  greeting: { color: colors.text, fontFamily: fonts.bold, fontSize: 30, lineHeight: 38, letterSpacing: -0.8 },
  ringText: { color: colors.text, fontFamily: fonts.bold, fontSize: 13 },
  section: { color: colors.text, fontFamily: fonts.bold, fontSize: 20, letterSpacing: -0.4, marginTop: spacing.md },
  error: { color: colors.danger, fontFamily: fonts.medium, fontSize: 14 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  yesterday: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  yesterdayText: { flex: 1, color: colors.text, fontFamily: fonts.medium, fontSize: 14 },
  bannerTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 15 },
  bannerText: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13 },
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
