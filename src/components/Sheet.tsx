import { Ionicons } from '@expo/vector-icons';
import { memo, useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { motionMs, NATIVE_DRIVER } from '@/lib/motion';
import { colors, fonts, radius, spacing } from '@/theme';

/** Mientras la hoja se cierra conserva lo último que enseñaba (al cerrar, su contenido ya se ha vaciado). */
const Frozen = memo(
  function Frozen({ children }: { active: boolean; children: ReactNode }) {
    return children;
  },
  (_prev, next) => !next.active,
);

/** Hoja inferior genérica (captura 02-editar-actividad). */
export function Sheet({
  visible,
  title,
  onClose,
  headerAction,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Botón extra a la izquierda de la ✕ (p. ej. la papelera de «Eliminar»). */
  headerAction?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  // En la web el Modal se pinta fuera de #root, así que el margen del indicador de inicio se pone aquí con CSS.
  const bottom = Platform.OS === 'web' ? (`calc(env(safe-area-inset-bottom) + ${spacing.lg}px)` as unknown as number) : insets.bottom + spacing.lg;
  // El fondo aparece fundido y solo se desliza la hoja: 0 = en su sitio, 1 = abajo
  const [down] = useState(() => new Animated.Value(1));
  useLayoutEffect(() => {
    Animated.timing(down, {
      toValue: visible ? 0 : 1,
      duration: motionMs(visible ? 300 : 220),
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [visible, down]);
  const translateY = down.interpolate({ inputRange: [0, 1], outputRange: [0, 420] });
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap} pointerEvents="box-none">
        <Animated.View style={[styles.sheet, { paddingBottom: bottom, transform: [{ translateY }] }]}>
          <Frozen active={visible}>
            <View style={styles.handle} />
            <View style={styles.header}>
              <Text style={styles.title}>{title}</Text>
              <View style={styles.headerActions}>
                {headerAction}
                <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Cerrar">
                  <Ionicons name="close" size={24} color={colors.textMuted} />
                </Pressable>
              </View>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
              {children}
            </ScrollView>
          </Frozen>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg + 4,
    borderTopRightRadius: radius.lg + 4,
    maxHeight: '90%',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: spacing.sm },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  title: { flex: 1, color: colors.text, fontFamily: fonts.display, fontSize: 20, letterSpacing: -0.5 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.md, gap: spacing.lg },
});
