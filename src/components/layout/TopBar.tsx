import { AppBar, Box, Button, IconButton, Toolbar, Tooltip, Typography } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import AddIcon from '@mui/icons-material/Add';
import LightModeIcon from '@mui/icons-material/LightMode';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightness';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { APP_NAME } from '@/constants/app';
import { useThemeMode } from '@/app/providers/ThemeModeProvider';
import { useExpenseDialog } from '@/features/expenses/context/ExpenseDialogProvider';
import type { ThemeMode } from '@/models/settings';
import { apiRequest, apiUrl, forgetSession } from '@/repositories/http/client';
import { useSnackbar } from '@/app/providers/SnackbarProvider';

const NEXT_MODE: Record<ThemeMode, ThemeMode> = {
  light: 'dark',
  dark: 'system',
  system: 'light',
};

const MODE_LABEL: Record<ThemeMode, string> = {
  light: 'Light',
  dark: 'Dark',
  system: 'System',
};

interface TopBarProps {
  onMenuClick: () => void;
}

export function TopBar({ onMenuClick }: TopBarProps) {
  const { mode, setMode } = useThemeMode();
  const { openAdd } = useExpenseDialog();
  const { notify } = useSnackbar();
  const signOut = async () => {
    try {
      await apiRequest('session', 'DELETE');
      forgetSession();
    } catch (error) {
      notify({
        message: error instanceof Error ? error.message : 'Could not sign out',
        severity: 'error',
      });
    }
  };

  const renderModeIcon = () => {
    if (mode === 'light') return <LightModeIcon />;
    if (mode === 'dark') return <DarkModeIcon />;
    return <SettingsBrightnessIcon />;
  };

  return (
    <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
      <Toolbar sx={{ gap: 1 }}>
        <IconButton
          edge="start"
          aria-label="Open navigation"
          onClick={onMenuClick}
          sx={{ display: { md: 'none' } }}
        >
          <MenuIcon />
        </IconButton>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 34,
              height: 34,
              borderRadius: 2,
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
            }}
          >
            <ReceiptLongIcon fontSize="small" />
          </Box>
          <Typography variant="h6" component="span" noWrap sx={{ fontWeight: 700 }}>
            {APP_NAME}
          </Typography>
        </Box>

        <Box sx={{ flexGrow: 1 }} />
        <Tooltip
          title={
            apiUrl
              ? 'Expenses are saved to your cloud database'
              : 'Data is stored only in this browser. Configure cloud storage to protect it.'
          }
        >
          <Typography
            variant="caption"
            sx={{
              display: { xs: 'none', md: 'block' },
              color: apiUrl ? 'success.main' : 'warning.main',
            }}
          >
            {apiUrl ? 'Cloud storage' : 'Browser storage only'}
          </Typography>
        </Tooltip>
        {apiUrl && <Button onClick={() => void signOut()}>Sign out</Button>}

        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={openAdd}
          sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
        >
          Add Expense
        </Button>
        <IconButton
          color="primary"
          aria-label="Add expense"
          onClick={openAdd}
          sx={{ display: { xs: 'inline-flex', sm: 'none' } }}
        >
          <AddIcon />
        </IconButton>

        <Tooltip title={`Theme: ${MODE_LABEL[mode]}`}>
          <IconButton
            aria-label={`Switch theme (current: ${MODE_LABEL[mode]})`}
            onClick={() => setMode(NEXT_MODE[mode])}
          >
            {renderModeIcon()}
          </IconButton>
        </Tooltip>
      </Toolbar>
    </AppBar>
  );
}

export default TopBar;
