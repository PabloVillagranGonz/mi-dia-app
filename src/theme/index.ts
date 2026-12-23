// Paleta y tipografía (spec §5, Diseño): fondo casi negro, tarjetas sin borde y un solo acento naranja.

export const colors = {
  bg: '#0C0C0E',          // fondo casi negro
  card: '#1A1A1E',        // tarjetas
  cardRaised: '#27272C',  // inputs, chips, hoja inferior
  border: '#2B2B31',
  text: '#FFFFFF',
  textMuted: '#9A9AA2',
  textFaint: '#6B6B74',
  accent: '#D9603B',      // naranja
  /** Degradado de la tarjeta AHORA (de arriba a la izquierda a abajo a la derecha). */
  accentGradient: ['#EB7A52', '#D9603B', '#B5411F'],
  /** Texto naranja sobre blanco. */
  accentDark: '#A93A1A',
  accentSoft: 'rgba(217, 96, 59, 0.15)',
  success: '#3BA55C',     // check de hecho
  danger: '#E5534B',
  free: '#3A4150',        // «Tiempo libre» (trazo discontinuo)
} as const;

export const fonts = {
  // Títulos, cifras y horas
  display: 'Inter_700Bold',
  displaySemi: 'Inter_600SemiBold',
  // Texto normal
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  pill: 999,
} as const;
