import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View, type ColorValue } from 'react-native';

import { colors, fonts } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

/** Icono con píldora de color detrás en la pestaña activa. */
function icon(name: IconName, active: IconName) {
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return (
      <View style={[styles.pill, focused && styles.pillActive]}>
        <Ionicons name={focused ? active : name} color={color as string} size={22} />
      </View>
    );
  }
  return TabIcon;
}

export default function TabsLayout() {
  // En la web la altura por defecto (49) corta las etiquetas. El indicador de inicio ya lo deja libre #root (index.html).
  const webBar = Platform.OS === 'web' ? { height: 68, paddingTop: 6, paddingBottom: 6 } : null;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border, ...webBar },
        tabBarLabelPosition: 'below-icon',
        tabBarIconStyle: { width: 56, height: 30 },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11, marginTop: 2 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Hoy', tabBarIcon: icon('today-outline', 'today') }} />
      <Tabs.Screen name="semana" options={{ title: 'Semana', tabBarIcon: icon('calendar-outline', 'calendar') }} />
      <Tabs.Screen name="rutina" options={{ title: 'Rutina', tabBarIcon: icon('repeat-outline', 'repeat') }} />
      <Tabs.Screen name="ajustes" options={{ title: 'Ajustes', tabBarIcon: icon('settings-outline', 'settings') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pillActive: { backgroundColor: colors.accentSoft },
});
