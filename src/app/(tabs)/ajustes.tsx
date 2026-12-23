// Ajustes (spec §5): recordatorio dominical, notificaciones, Google Calendar, categorías y cerrar sesión.

import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Alert } from '@/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CategoryDot } from '@/components/CategoryChip';
import { DangerButton, ErrorText, TimeField, Toggle } from '@/components/form';
import { auth, errorMessage, repo, usingMockData, type Weekday } from '@/data';
import { weekdayName, weekdayShort } from '@/domain/time';
import { useCategories } from '@/hooks/useCategories';
import { useRepoQuery } from '@/hooks/useRepoQuery';
import { useMyFlags } from '@/hooks/useMyFlags';
import { useSession } from '@/hooks/useSession';
import { GoogleCalendarSettings } from '@/components/GoogleCalendarSettings';
import { SettingsGroup, SettingsRow } from '@/components/SettingsRow';
import { WebPushSettings } from '@/components/WebPushSettings';
import { notificationsSupported, scheduledCount, sendTest } from '@/notifications';
import { colors, fonts, radius, spacing } from '@/theme';

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export default function AjustesScreen() {
  const session = useSession();
  const flags = useMyFlags();
  const q = useRepoQuery(() => repo.getSettings(), 'settings');
  const s = q.data;
  const [error, setError] = useState<string | null>(null);
  const [reminderOpen, setReminderOpen] = useState(false);
  const { categories } = useCategories();
  const [testMsg, setTestMsg] = useState<string | null>(null);

  async function test() {
    setTestMsg(null);
    const ok = await sendTest();
    if (!ok) {
      setTestMsg('Sin permiso. Actívalo en los ajustes del móvil → Notificaciones → Mi Día.');
      return;
    }
    const n = await scheduledCount();
    setTestMsg(`Llegará en 5 segundos (bloquea el móvil para verla). Avisos programados: ${n}.`);
  }

  async function update(patch: Parameters<typeof repo.updateSettings>[0]) {
    setError(null);
    try {
      await repo.updateSettings(patch);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  function logout() {
    Alert.alert('Cerrar sesión', 'Tendrás que volver a escribir tu email y contraseña.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: () => auth.signOut() },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Ajustes</Text>

        <View style={styles.profile}>
          <LinearGradient colors={colors.accentGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
            <Text style={styles.initial}>{(session?.email ?? '·')[0].toUpperCase()}</Text>
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={styles.email} numberOfLines={1}>
              {session?.email ?? '—'}
            </Text>
            <Text style={styles.hint}>
              {usingMockData
                ? 'Sin .env.local: nada se guarda.'
                : flags.is_demo
                  ? 'Demo: prueba lo que quieras, se restablece cada noche.'
                  : 'Sesión iniciada'}
            </Text>
          </View>
        </View>
        <ErrorText>{error ?? q.error}</ErrorText>

        <SettingsGroup title="Avisos">
          <SettingsRow
            first
            icon="notifications"
            tint={colors.accent}
            title="Notificaciones"
            value="Al empezar cada actividad"
            right={
              <Toggle
                label="Notificaciones"
                value={s?.notifications_enabled ?? true}
                onChange={(v) => update({ notifications_enabled: v })}
              />
            }
          >
            <View>
              {notificationsSupported ? (
                <Pressable onPress={test} style={styles.testBtn}>
                  <Ionicons name="paper-plane-outline" size={18} color={colors.accent} />
                  <Text style={styles.testText}>Enviar notificación de prueba</Text>
                </Pressable>
              ) : flags.is_demo ? (
                <Text style={styles.hint}>Los avisos al móvil no están disponibles en la demo.</Text>
              ) : (
                <WebPushSettings />
              )}
              {testMsg ? <Text style={styles.hint}>{testMsg}</Text> : null}
            </View>
          </SettingsRow>
          <SettingsRow
            icon="alarm"
            tint="#F5B544"
            title="Planificar la semana"
            value={s ? `Te lo recuerda el ${weekdayName(s.planning_reminder_weekday)} a las ${s.planning_reminder_time}` : undefined}
            open={reminderOpen}
            onPress={() => setReminderOpen((v) => !v)}
          >
            <View style={styles.days}>
              {WEEKDAYS.map((w) => {
                const on = s?.planning_reminder_weekday === w;
                return (
                  <Pressable
                    key={w}
                    onPress={() => update({ planning_reminder_weekday: w })}
                    accessibilityRole="button"
                    accessibilityLabel={weekdayName(w)}
                    accessibilityState={{ selected: on }}
                    style={[styles.day, on && styles.dayOn]}
                  >
                    <Text style={[styles.dayText, on && { color: colors.text }]}>{weekdayShort(w)}</Text>
                  </Pressable>
                );
              })}
            </View>
            {s ? (
              <TimeField label="Hora" value={s.planning_reminder_time} onChange={(t) => update({ planning_reminder_time: t })} />
            ) : null}
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="Tu planificación">
          <SettingsRow
            first
            icon="pricetags"
            tint="#B07CFF"
            title="Categorías"
            onPress={() => router.push('/categorias')}
            right={
              <View style={styles.dots}>
                {categories.slice(0, 6).map((c) => (
                  <CategoryDot key={c.id} color={c.color} size={10} />
                ))}
              </View>
            }
          />
          {!flags.is_demo ? <GoogleCalendarSettings /> : null}
        </SettingsGroup>

        {!usingMockData ? (
          <View style={{ marginTop: spacing.xl }}>
            <DangerButton title="Cerrar sesión" icon="log-out-outline" onPress={logout} />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.sm },
  title: { color: colors.text, fontFamily: fonts.display, fontSize: 30, letterSpacing: -0.5, lineHeight: 36 },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.sm,
  },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.text, fontFamily: fonts.bold, fontSize: 22 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.cardRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: colors.accent },
  dayText: { color: colors.textMuted, fontFamily: fonts.display, fontSize: 14 },
  dots: { flexDirection: 'row', gap: 5 },
  hint: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13 },
  testBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  testText: { color: colors.accent, fontFamily: fonts.semibold, fontSize: 15 },
  email: { color: colors.text, fontFamily: fonts.semibold, fontSize: 16 },
});
