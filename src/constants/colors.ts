/**
 * Dementia-friendly accessible color palette for Memory Lane.
 * Designed to meet WCAG AAA contrast ratios on text and touch elements.
 * Features calming earthy tones (Sage, Warm Cream, Deep Navy) to reduce
 * agitation, confusion, and sensory overload.
 */

export const Colors = {
  // Primary brand / Expressive Forest Evergreen (M3 anchor)
  primary: '#1A4D36',        // Deep Forest Evergreen - grounding, high contrast WCAG AAA
  primaryLight: '#E8F3EC',   // Soft mint tonal surface for chips and active containers
  primaryContainer: '#235D43', // Mid evergreen tonal container
  primaryMuted: '#2D614A',   // Balanced sage for action buttons
  primaryPressed: '#123927', // Deeper active press state

  // Accent & Attention colors (Terracotta & Warm Clay from Material 3 Expressive)
  accentWarm: '#C86A4B',     // Terracotta Amber for "Read Day" and high-visibility actions
  accentWarmLight: '#FDF2EC',// Warm clay cream background
  accentWarmPressed: '#B3583A',// Active terracotta press
  accentBlue: '#2A5D88',     // Soothing sky slate for secondary actions
  accentBlueLight: '#EEF5FA',
  accentMint: '#D2E8DA',     // Expressive mint chip container for relationship badges

  // Status & Routine Indicators
  success: '#1D6B42',        // Deep forest green for completed tasks
  successLight: '#E8F5ED',   // Soft success background
  danger: '#A82828',         // Controlled crimson for delete/destructive actions
  dangerLight: '#FDECEC',    // Soft tinted red for warning backgrounds
  info: '#205B7A',           // Clear informational indicator
  infoLight: '#EBF4F9',

  // Neutrals & Readability Backgrounds (Warm cream to reduce screen glare)
  background: '#FBF9F4',     // Calming warm cream canvas (Material 3 Expressive)
  surface: '#FFFFFF',        // Pure white for elevated cards
  surfaceElevated: '#FFFFFF',
  surfaceTonal: '#F4F1EA',   // Subtle tonal elevation surface
  surfaceMuted: '#EFECE4',   // Distinct warm surface for list rows

  // High-Contrast Typography (Exceeds WCAG AAA 7:1 ratio)
  textPrimary: '#141E18',    // Deep Charcoal Forest - near black with soft warmth
  textSecondary: '#384A3F',  // Medium high-contrast charcoal green
  textMuted: '#5F7266',      // Supporting helper text (still passes AA)
  textInverse: '#FFFFFF',    // Crisp white text on dark buttons

  // Borders & Dividers (Defined borders aid visual perception for cognitive impairment)
  border: '#DDE5DF',         // Sturdy, crisp border for cards & inputs
  borderStrong: '#A3B5A8',   // Enhanced borders for active inputs
  borderLight: '#EDF2EE',

  // Interactive Target Aids
  focusRing: '#1A4D36',      // Accessible focus outline
  touchFeedback: '#D5E6DC',  // Obvious tap feedback
  disabled: '#A8B3AC',
  disabledSurface: '#E8ECE9',
} as const;

export type ColorName = keyof typeof Colors;
