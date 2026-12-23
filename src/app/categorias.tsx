// Categorías (spec §5): nombre, color de una paleta y orden (arrastrando). Crear, editar y borrar.

import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Alert } from '@/lib/alert';

import { CategoryDot } from '@/components/CategoryChip';
import { CategoryList } from '@/components/CategoryList';
import { ErrorText, Input, Label, PrimaryButton } from '@/components/form';
import { PushScreen } from '@/components/PushScreen';
import { Sheet } from '@/components/Sheet';
import { errorMessage, repo, type Category } from '@/data';
import { formatDuration } from '@/domain/time';
import { categoryHours } from '@/domain/weekSummary';
import { useCategories } from '@/hooks/useCategories';
import { useRepoQuery } from '@/hooks/useRepoQuery';
import { colors, fonts, radius, spacing } from '@/theme';

const COLOR_NAMES: Record<string, string> = {
  '#4F8CFF': 'Azul',
  '#B07CFF': 'Violeta',
  '#34D399': 'Verde',
  '#F5B544': 'Amarillo',
  '#F472B6': 'Rosa',
  '#22D3EE': 'Turquesa',
  '#FB923C': 'Naranja',
  '#A3E635': 'Lima',
  '#F87171': 'Rojo',
  '#94A3B8': 'Gris',
};
const PALETTE = Object.keys(COLOR_NAMES);

type Target = { mode: 'edit'; category: Category } | { mode: 'create' };

export default function CategoriasScreen() {
  const { categories } = useCategories();
  const templates = useRepoQuery(() => repo.getTemplates(), 'templates');
  const [target, setTarget] = useState<Target | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  // Orden recién soltado: se ve ya, sin esperar a que se guarde
  const [order, setOrder] = useState<string[] | null>(null);
  const shown = useMemo(() => {
    if (!order) return categories;
    const at = (c: Category) => (order.includes(c.id) ? order.indexOf(c.id) : order.length);
    return [...categories].sort((a, b) => at(a) - at(b));
  }, [categories, order]);

  const all = templates.data;
  const hours = categoryHours(all ?? []);
  const total = hours.reduce((n, h) => n + h.planned, 0);
  const minutesOf = (id: string) => hours.find((h) => h.category_id === id)?.planned ?? 0;

  function usageOf(c: Category): string {
    if (!all) return ' ';
    const minutes = minutesOf(c.id);
    if (minutes) return `${formatDuration(minutes)} a la semana`;
    return all.some((t) => t.category_id === c.id) ? 'Solo en actividades fijas' : 'Sin usar en tu rutina';
  }

  async function reorder(ordered: Category[]) {
    setError(null);
    setOrder(ordered.map((c) => c.id));
    setSaving(true);
    try {
      // Reasignar el orden a toda la lista para evitar empates
      await Promise.all(ordered.map((c, i) => repo.saveCategory({ name: c.name, color: c.color, sort_order: i }, c.id)));
    } catch (e) {
      setOrder(null);
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <PushScreen>
      <ScrollView contentContainerStyle={styles.content} scrollEnabled={Platform.OS === 'web' || !dragging}>
        <Text style={styles.title}>Categorías</Text>
        <ErrorText>{error}</ErrorText>

        {total ? (
          <View style={styles.summary}>
            <View style={styles.summaryHead}>
              <Text style={styles.total}>{formatDuration(total)}</Text>
              <Text style={styles.muted}>de tareas en tu semana tipo</Text>
            </View>
            <View style={styles.band}>
              {shown.map((c) =>
                minutesOf(c.id) ? <View key={c.id} style={{ flex: minutesOf(c.id), backgroundColor: c.color }} /> : null,
              )}
              {hours.map((h) =>
                shown.some((c) => c.id === h.category_id) ? null : (
                  <View key={h.category_id ?? 'none'} style={{ flex: h.planned, backgroundColor: colors.textFaint }} />
                ),
              )}
            </View>
          </View>
        ) : null}

        <CategoryList
          categories={shown}
          usageOf={usageOf}
          onPress={(c) => setTarget({ mode: 'edit', category: c })}
          onReorder={reorder}
          locked={saving}
          onDragChange={setDragging}
        />

        <Pressable
          onPress={() => setTarget({ mode: 'create' })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.add, pressed && { opacity: 0.6 }]}
        >
          <Ionicons name="add" size={20} color={colors.accent} />
          <Text style={styles.addText}>Nueva categoría</Text>
        </Pressable>
        {shown.length > 1 ? <Text style={styles.tip}>Mantén pulsada una para cambiar el orden</Text> : null}
      </ScrollView>

      <CategorySheet target={target} categories={categories} onClose={() => setTarget(null)} />
    </PushScreen>
  );
}

function CategorySheet({ target, categories, onClose }: { target: Target | null; categories: Category[]; onClose: () => void }) {
  const nextOrder = categories.length;
  const [name, setName] = useState('');
  const [color, setColor] = useState(PALETTE[0]);
  const [error, setError] = useState<string | null>(null);

  // Rellenar el formulario al abrir (durante el render, sin efecto)
  const [prevTarget, setPrevTarget] = useState<Target | null>(null);
  if (target !== prevTarget) {
    setPrevTarget(target);
    setError(null);
    if (target?.mode === 'edit') {
      setName(target.category.name);
      setColor(target.category.color);
    } else if (target) {
      setName('');
      // El primero libre, para que no se confundan dos categorías
      setColor(PALETTE.find((p) => !categories.some((c) => c.color === p)) ?? PALETTE[nextOrder % PALETTE.length]);
    }
  }

  async function save() {
    if (!target) return;
    try {
      if (target.mode === 'edit') {
        await repo.saveCategory({ name, color, sort_order: target.category.sort_order }, target.category.id);
      } else {
        await repo.saveCategory({ name, color, sort_order: nextOrder });
      }
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  function remove() {
    if (target?.mode !== 'edit') return;
    const c = target.category;
    Alert.alert('Eliminar categoría', `¿Eliminar «${c.name}»? Las actividades que la usan quedarán sin categoría.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await repo.deleteCategory(c.id);
            onClose();
          } catch (e) {
            setError(errorMessage(e));
          }
        },
      },
    ]);
  }

  return (
    <Sheet
      visible={!!target}
      title={target?.mode === 'edit' ? 'Editar categoría' : 'Nueva categoría'}
      onClose={onClose}
      headerAction={
        target?.mode === 'edit' ? (
          <Pressable onPress={remove} hitSlop={12} accessibilityLabel="Eliminar">
            <Ionicons name="trash-outline" size={22} color={colors.danger} />
          </Pressable>
        ) : null
      }
    >
      <View style={styles.preview}>
        <Text style={styles.previewTime}>18:00</Text>
        <View style={[styles.previewBar, { backgroundColor: color }]} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.previewTitle}>Así se verá en tu día</Text>
          <View style={styles.previewMeta}>
            <CategoryDot color={color} />
            <Text style={styles.muted} numberOfLines={1}>
              {name.trim() || 'Sin nombre'}
            </Text>
          </View>
        </View>
      </View>
      <View>
        <Label>Nombre</Label>
        <Input value={name} onChangeText={setName} placeholder="Música, Familia…" />
      </View>
      <View>
        <Label>Color</Label>
        <View style={styles.palette}>
          {PALETTE.map((p) => (
            <View key={p} style={styles.swatchCell}>
              <Pressable
                onPress={() => setColor(p)}
                accessibilityRole="radio"
                accessibilityLabel={COLOR_NAMES[p]}
                accessibilityState={{ checked: color === p }}
                style={[styles.swatch, { borderColor: color === p ? p : 'transparent' }]}
              >
                <View style={[styles.swatchFill, { backgroundColor: p }]}>
                  {color === p ? <Ionicons name="checkmark" size={20} color="#111" /> : null}
                </View>
              </Pressable>
            </View>
          ))}
        </View>
      </View>
      <ErrorText>{error}</ErrorText>
      <PrimaryButton title={target?.mode === 'edit' ? 'Guardar cambios' : 'Crear categoría'} onPress={save} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: 30, lineHeight: 38, letterSpacing: -0.8 },
  muted: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13 },
  summary: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  summaryHead: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: spacing.sm },
  total: { color: colors.text, fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.6 },
  band: { flexDirection: 'row', gap: 2, height: 14, borderRadius: 7, overflow: 'hidden' },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 56,
    marginTop: -spacing.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.free,
    borderRadius: radius.md,
  },
  addText: { color: colors.accent, fontFamily: fonts.semibold, fontSize: 15 },
  tip: { color: colors.textFaint, fontFamily: fonts.regular, fontSize: 13, textAlign: 'center' },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  previewTime: { minWidth: 48, color: colors.text, fontFamily: fonts.bold, fontSize: 16, textAlign: 'center' },
  previewBar: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  previewTitle: { color: colors.text, fontFamily: fonts.semibold, fontSize: 16 },
  previewMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  palette: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  // Cinco por fila
  swatchCell: { width: '20%', alignItems: 'center' },
  swatch: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, padding: 4 },
  swatchFill: { flex: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
