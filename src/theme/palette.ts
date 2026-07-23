import type { PaletteOptions } from '@mui/material/styles';

export const lightPalette: PaletteOptions = {
  mode: 'light',
  primary: {
    main: '#4F46E5',
    light: '#6366F1',
    dark: '#4338CA',
    contrastText: '#FFFFFF',
  },
  secondary: {
    main: '#0EA5E9',
    light: '#38BDF8',
    dark: '#0284C7',
    contrastText: '#FFFFFF',
  },
  success: { main: '#16A34A', light: '#22C55E', dark: '#15803D' },
  error: { main: '#DC2626', light: '#EF4444', dark: '#B91C1C' },
  warning: { main: '#F59E0B', light: '#FBBF24', dark: '#D97706' },
  info: { main: '#0284C7', light: '#38BDF8', dark: '#0369A1' },
  background: {
    default: '#F4F6FB',
    paper: '#FFFFFF',
  },
  text: {
    primary: '#111827',
    secondary: '#5B6472',
  },
  divider: 'rgba(17, 24, 39, 0.08)',
};

export const darkPalette: PaletteOptions = {
  mode: 'dark',
  primary: {
    main: '#818CF8',
    light: '#A5B4FC',
    dark: '#6366F1',
    contrastText: '#0B1020',
  },
  secondary: {
    main: '#38BDF8',
    light: '#7DD3FC',
    dark: '#0EA5E9',
    contrastText: '#0B1020',
  },
  success: { main: '#22C55E', light: '#4ADE80', dark: '#16A34A' },
  error: { main: '#F87171', light: '#FCA5A5', dark: '#EF4444' },
  warning: { main: '#FBBF24', light: '#FCD34D', dark: '#F59E0B' },
  info: { main: '#38BDF8', light: '#7DD3FC', dark: '#0EA5E9' },
  background: {
    default: '#0B1020',
    paper: '#141B2E',
  },
  text: {
    primary: '#F3F4F6',
    secondary: '#9CA3AF',
  },
  divider: 'rgba(148, 163, 184, 0.16)',
};

export const palettes: Record<'light' | 'dark', PaletteOptions> = {
  light: lightPalette,
  dark: darkPalette,
};
