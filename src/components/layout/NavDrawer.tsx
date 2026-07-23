import type { ComponentType } from 'react';
import {
  Box,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
} from '@mui/material';
import type { SvgIconProps } from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import CategoryIcon from '@mui/icons-material/Category';
import PaymentIcon from '@mui/icons-material/Payment';
import BarChartIcon from '@mui/icons-material/BarChart';
import TableChartIcon from '@mui/icons-material/TableChart';
import SettingsIcon from '@mui/icons-material/Settings';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';

export const DRAWER_WIDTH = 264;

interface NavItem {
  label: string;
  path: string;
  icon: ComponentType<SvgIconProps>;
}

const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Dashboard', path: ROUTES.dashboard, icon: DashboardIcon },
  { label: 'Expenses', path: ROUTES.expenses, icon: ReceiptLongIcon },
  { label: 'Categories', path: ROUTES.categories, icon: CategoryIcon },
  { label: 'Payment Methods', path: ROUTES.paymentMethods, icon: PaymentIcon },
  { label: 'Analytics', path: ROUTES.analytics, icon: BarChartIcon },
  { label: 'Item Grid', path: ROUTES.grid, icon: TableChartIcon },
  { label: 'Settings', path: ROUTES.settings, icon: SettingsIcon },
];

const isActive = (pathname: string, path: string): boolean =>
  path === ROUTES.dashboard ? pathname === path : pathname.startsWith(path);

interface NavDrawerProps {
  onNavigate?: () => void;
}

export function NavDrawer({ onNavigate }: NavDrawerProps) {
  const { pathname } = useLocation();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar sx={{ px: 3 }}>
        <Typography variant="overline" color="text.secondary" noWrap>
          Navigation
        </Typography>
      </Toolbar>
      <List sx={{ px: 1.5, flexGrow: 1 }}>
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.path);
          const Icon = item.icon;
          return (
            <ListItemButton
              key={item.path}
              component={RouterLink}
              to={item.path}
              selected={active}
              onClick={onNavigate}
            >
              <ListItemIcon sx={{ minWidth: 40, color: active ? 'primary.main' : 'inherit' }}>
                <Icon fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                slotProps={{
                  primary: {
                    sx: {
                      fontWeight: active ? 600 : 500,
                      color: active ? 'primary.main' : 'text.primary',
                    },
                  },
                }}
              />
            </ListItemButton>
          );
        })}
      </List>
    </Box>
  );
}

export default NavDrawer;
