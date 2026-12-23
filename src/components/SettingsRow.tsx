// Piezas de Ajustes: grupo (tarjeta con filas) y fila con icono, valor y, si se despliega, su contenido.

import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius, spacing } from '@/theme';

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

interface RowProps {
  icon: keyof typeof Ionicons.glyphMap;
  /** Color del cuadradito del icono. */
  tint: string;
  title: string;
  /** Estado actual, en pequeño bajo el título. */
  value?: string;
  /** Primera del grupo: sin línea encima. */
  first?: boolean;
  onPress?: () => void;
  /** Si está, la fila se despliega: abierta o cerrada. */
  open?: boolean;
  right?: ReactNode;
  /** Se ve siempre; con `open`, solo desplegada. */
  children?: ReactNode;
}

export function SettingsRow({ icon, tint, title, value, first, onPress, open, right, children }: RowProps) {
  const expandable = open !== undefined;
  return (
    <View style={!first && styles.separator}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityState={expandable ? { expanded: open } : undefined}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      >
        <View style={[styles.icon, { backgroundColor: `${tint}26` }]}>
          <Ionicons name={icon} size={18} color={tint} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title}</Text>
          {value ? (
            <Text style={styles.value} numberOfLines={2}>
              {value}
            </Text>
          ) : null}
        </View>
        {right}
        {onPress ? (
          <Ionicons name={expandable ? (open ? 'chevron-up' : 'chevron-down') : 'chevron-forward'} size={18} color={colors.textFaint} />
        ) : null}
      </Pressable>
      {children && open !== false ? <View style={styles.content}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm, marginTop: spacing.md },
  groupTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 18, letterSpacing: -0.3 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: spacing.lg },
  separator: { borderTopWidth: 1, borderTopColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64, paddingVertical: spacing.md },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontFamily: fonts.semibold, fontSize: 16 },
  value: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13, marginTop: 1 },
  content: { gap: spacing.md, paddingBottom: spacing.lg },
});
