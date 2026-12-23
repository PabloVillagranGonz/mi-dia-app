// Selector de hora en Android: la hora se ve en el campo y al tocarla se abre el reloj del sistema.
// (El componente de iOS, en Android, abriría la ventana solo al pintarse.)
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, StyleSheet, Text } from 'react-native';

import type { HHMM } from '@/data';
import { fromMinutes, toMinutes } from '@/domain/time';
import { colors, fonts } from '@/theme';

export function TimePicker({ value, onChange }: { value: HHMM; onChange: (v: HHMM) => void }) {
  const mins = toMinutes(value) % (24 * 60); // 24:00 se muestra como 00:00

  function open() {
    DateTimePickerAndroid.open({
      value: new Date(2000, 0, 1, Math.floor(mins / 60), mins % 60),
      mode: 'time',
      is24Hour: true,
      positiveButton: { label: 'Aceptar', textColor: colors.accent },
      negativeButton: { label: 'Cancelar', textColor: colors.textMuted },
      onValueChange: (_e, d) => onChange(fromMinutes(d.getHours() * 60 + d.getMinutes())),
    });
  }

  return (
    <Pressable onPress={open} accessibilityRole="button" style={({ pressed }) => [styles.box, pressed && { opacity: 0.6 }]}>
      <Text style={styles.text}>{fromMinutes(mins)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch', minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  text: { color: colors.text, fontFamily: fonts.displaySemi, fontSize: 17 },
});
