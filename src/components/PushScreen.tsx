// Pantalla que se abre encima de una pestaña (Categorías, un día), con «Atrás».
// En la web el Stack cambia de golpe: aquí entra deslizándose y sale igual. En nativo ya lo anima el Stack.

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { motionMs, NATIVE_DRIVER } from '@/lib/motion';
import { colors, fonts, radius, spacing } from '@/theme';

const OFFSET = 56;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export function PushScreen({ children }: { children: ReactNode }) {
  // 0 = fuera (a la derecha), 1 = en su sitio
  const [shown] = useState(() => new Animated.Value(Platform.OS === 'web' ? 0 : 1));
  const leaving = useRef(false);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    Animated.timing(shown, { toValue: 1, duration: motionMs(280), easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE_DRIVER }).start();
  }, [shown]);

  function back() {
    if (Platform.OS !== 'web') return goBack();
    if (leaving.current) return;
    leaving.current = true;
    Animated.timing(shown, { toValue: 0, duration: motionMs(150), easing: Easing.in(Easing.quad), useNativeDriver: NATIVE_DRIVER }).start(goBack);
  }

  const translateX = shown.interpolate({ inputRange: [0, 1], outputRange: [OFFSET, 0] });
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Animated.View style={[styles.body, { opacity: shown, transform: [{ translateX }] }]}>
        <View style={styles.topBar}>
          <Pressable
            onPress={back}
            hitSlop={12}
            accessibilityRole="button"
            style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}
          >
            <Ionicons name="chevron-back" size={20} color={colors.text} />
            <Text style={styles.backText}>Atrás</Text>
          </Pressable>
        </View>
        {children}
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  body: { flex: 1 },
  topBar: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
  },
  backText: { color: colors.text, fontFamily: fonts.medium, fontSize: 15 },
});
