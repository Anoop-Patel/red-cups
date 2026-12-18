import { createTheme, type Theme } from '@mui/material/styles';
import type { ThemeMode } from '@/types';

/** Brand tokens shared by MUI and SCSS (see styles/_tokens.scss). */
export const BRAND = {
  primary: '#B91C1C',
  primaryDark: '#991B1B',
  primaryOnDark: '#F87171',
  bgLight: '#F8FAFC',
  bgDark: '#0B1120',
  paperDark: '#111827',
  textLight: '#1F2937',
  textDark: '#E5E7EB',
};

/** Mobile < 768 ≤ tablet < 1024 ≤ desktop */
export const BREAKPOINTS = { xs: 0, sm: 480, md: 768, lg: 1024, xl: 1366 };

export const buildTheme = (mode: ThemeMode): Theme => {
  const dark = mode === 'dark';
  return createTheme({
    breakpoints: { values: BREAKPOINTS },
    palette: {
      mode,
      primary: { main: dark ? BRAND.primaryOnDark : BRAND.primary, contrastText: dark ? '#1F0A0A' : '#FFFFFF' },
      secondary: { main: dark ? '#E5E7EB' : '#FFFFFF', contrastText: BRAND.primary },
      success: { main: dark ? '#4ADE80' : '#15803D' },
      warning: { main: dark ? '#FBBF24' : '#C2410C' },
      error: { main: dark ? '#F87171' : '#B91C1C' },
      background: { default: dark ? BRAND.bgDark : BRAND.bgLight, paper: dark ? BRAND.paperDark : '#FFFFFF' },
      text: {
        primary: dark ? BRAND.textDark : BRAND.textLight,
        secondary: dark ? '#9CA3AF' : '#64748B',
      },
      divider: dark ? 'rgba(148,163,184,0.16)' : '#E2E8F0',
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      button: { textTransform: 'none', fontWeight: 600 },
      h1: { fontWeight: 700 },
      h2: { fontWeight: 700 },
      h3: { fontWeight: 700 },
      h4: { fontWeight: 700 },
      h5: { fontWeight: 700 },
      h6: { fontWeight: 600 },
    },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { minHeight: 44, borderRadius: 10, paddingInline: 18 }, sizeSmall: { minHeight: 36 } },
      },
      MuiIconButton: { styleOverrides: { root: { minWidth: 44, minHeight: 44 } } },
      MuiTextField: { defaultProps: { fullWidth: true } },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 10, minHeight: 48 } } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 16, backgroundImage: 'none' } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiMenuItem: { styleOverrides: { root: { minHeight: 44, gap: 12 } } },
      MuiTooltip: { defaultProps: { arrow: true } },
      MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
      MuiTableCell: {
        styleOverrides: {
          head: { fontWeight: 600, fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em' },
        },
      },
    },
  });
};
