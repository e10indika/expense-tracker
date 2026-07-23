import { createTheme } from '@mui/material/styles';
import type { Theme } from '@mui/material/styles';
import { palettes } from './palette';
import { typography } from './typography';

export const createAppTheme = (mode: 'light' | 'dark'): Theme => {
  const theme = createTheme({
    palette: palettes[mode],
    typography,
    shape: { borderRadius: 12 },
  });

  return createTheme(theme, {
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            scrollbarWidth: 'thin',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
        },
      },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: 16,
            boxShadow:
              mode === 'light'
                ? '0 1px 2px rgba(16, 24, 40, 0.04), 0 1px 3px rgba(16, 24, 40, 0.06)'
                : '0 1px 2px rgba(0, 0, 0, 0.4)',
          },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: 10,
            paddingInline: 16,
          },
        },
      },
      MuiAppBar: {
        defaultProps: { color: 'default', elevation: 0 },
        styleOverrides: {
          root: {
            backdropFilter: 'saturate(180%) blur(8px)',
            borderBottom: `1px solid ${theme.palette.divider}`,
            backgroundColor:
              mode === 'light' ? 'rgba(255, 255, 255, 0.8)' : 'rgba(20, 27, 46, 0.8)',
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            borderRight: `1px solid ${theme.palette.divider}`,
            backgroundImage: 'none',
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            marginBottom: 2,
          },
        },
      },
      MuiTooltip: {
        defaultProps: { arrow: true },
      },
    },
  });
};
