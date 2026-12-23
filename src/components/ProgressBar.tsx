import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

/** Barra fina animada. */
export function ProgressBar({ ratio, height = 6 }: { ratio: number; height?: number }) {
  const [anim] = useState(() => new Animated.Value(ratio));
  useEffect(() => {
    Animated.timing(anim, { toValue: ratio, duration: 450, useNativeDriver: false }).start();
  }, [ratio, anim]);
  const width = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      <Animated.View style={[styles.fill, { width, borderRadius: height / 2 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { backgroundColor: colors.cardRaised, overflow: 'hidden', width: '100%' },
  fill: { height: '100%', backgroundColor: colors.accent },
});
