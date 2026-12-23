// Lista de categorías: color, nombre y lo que ocupa en la rutina. Mantener pulsada para cambiar el orden.

import { Ionicons } from '@expo/vector-icons';
import { useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Category } from '@/data';
import { useLongPressDrag } from '@/hooks/useLongPressDrag';
import { NATIVE_DRIVER } from '@/lib/motion';
import { colors, fonts, radius, spacing } from '@/theme';

const ROW_HEIGHT = 68;
const STEP = ROW_HEIGHT + spacing.sm;

interface Props {
  categories: Category[];
  /** Uso en la rutina, en pequeño bajo el nombre. */
  usageOf: (c: Category) => string;
  onPress: (c: Category) => void;
  /** Orden nuevo completo. */
  onReorder: (ordered: Category[]) => void;
  /** Mientras se guarda un orden no se empieza otro. */
  locked: boolean;
  onDragChange: (dragging: boolean) => void;
}

export function CategoryList({ categories, usageOf, onPress, onReorder, locked, onDragChange }: Props) {
  const [dy] = useState(() => new Animated.Value(0));
  const [drag, setDrag] = useState<{ id: string; to: number } | null>(null);
  const from = drag ? categories.findIndex((c) => c.id === drag.id) : -1;
  const to = drag?.to ?? -1;

  const container = useRef<ComponentRef<typeof View>>(null);
  const gesture = useLongPressDrag(container, {
    canDrag: () => !locked && categories.length > 1,
    onStart: (id) => {
      dy.setValue(0);
      setDrag({ id, to: categories.findIndex((c) => c.id === id) });
      onDragChange(true);
    },
    onMove: (delta) => {
      if (!drag || from < 0) return;
      dy.setValue(delta);
      const next = Math.max(0, Math.min(categories.length - 1, from + Math.round(delta / STEP)));
      if (next !== to) setDrag({ ...drag, to: next });
    },
    onEnd: (cancelled) => {
      setDrag(null);
      onDragChange(false);
      if (cancelled || from < 0 || to === from) return;
      const ordered = [...categories];
      ordered.splice(to, 0, ...ordered.splice(from, 1));
      onReorder(ordered);
    },
  });

  function shiftOf(index: number): number {
    if (from < 0) return 0;
    if (index > from && index <= to) return -STEP;
    if (index < from && index >= to) return STEP;
    return 0;
  }

  return (
    <View ref={container} {...gesture.containerProps}>
      {categories.map((c, i) => {
        const lifted = i === from;
        return (
          <Row key={c.id} shift={shiftOf(i)} dragging={from >= 0} dy={lifted ? dy : undefined} rowProps={gesture.rowProps(c.id)}>
            <Pressable
              onPress={() => onPress(c)}
              {...gesture.pressProps(c.id)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && !lifted && { opacity: 0.7 }, lifted && styles.lifted]}
            >
              <View style={[styles.swatch, { backgroundColor: `${c.color}26` }]}>
                <View style={[styles.dot, { backgroundColor: c.color }]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={styles.usage} numberOfLines={1}>
                  {usageOf(c)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
            </Pressable>
          </Row>
        );
      })}
    </View>
  );
}

interface RowProps {
  shift: number;
  dragging: boolean;
  /** Solo la que se arrastra: sigue al dedo. */
  dy?: Animated.Value;
  rowProps: { id?: string };
  children: ReactNode;
}

function Row({ shift, dragging, dy, rowProps, children }: RowProps) {
  const [offset] = useState(() => new Animated.Value(0));
  useLayoutEffect(() => {
    if (!dragging) {
      // Al soltar ya sale en el orden nuevo: sin animación para que no salte
      offset.stopAnimation();
      offset.setValue(0);
      return;
    }
    Animated.timing(offset, { toValue: shift, duration: 150, useNativeDriver: NATIVE_DRIVER }).start();
  }, [shift, dragging, offset]);
  return (
    <Animated.View {...rowProps} style={[styles.slot, dy && styles.onTop, { transform: [{ translateY: dy ?? offset }] }]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slot: { height: STEP },
  onTop: { zIndex: 10, elevation: 10 },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.card,
  },
  lifted: { backgroundColor: colors.cardRaised, borderColor: colors.accent },
  swatch: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 16, height: 16, borderRadius: 8 },
  name: { color: colors.text, fontFamily: fonts.semibold, fontSize: 16 },
  usage: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13, marginTop: 1 },
});
