import { Suspense } from 'react';
import { Tab, Tabs } from '@mui/material';
import { Link as RouterLink, Outlet, useLocation } from 'react-router-dom';
import { PageContainer } from '@/components/layout/PageContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ROUTES } from '@/constants/routes';

const TABS: ReadonlyArray<{ label: string; path: string }> = [
  { label: 'General', path: ROUTES.settings },
  { label: 'Categories', path: ROUTES.categories },
  { label: 'Payment Methods', path: ROUTES.paymentMethods },
];

// Falls back to the General tab so the value always matches a rendered Tab,
// which keeps MUI from warning about an out-of-range Tabs value.
const activeTab = (pathname: string): string => {
  if (pathname.startsWith(ROUTES.categories)) return ROUTES.categories;
  if (pathname.startsWith(ROUTES.paymentMethods)) return ROUTES.paymentMethods;
  return ROUTES.settings;
};

export function SettingsLayout() {
  const { pathname } = useLocation();

  return (
    <PageContainer title="Settings" subtitle="Tune the app to how you work">
      <Tabs
        value={activeTab(pathname)}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        aria-label="Settings sections"
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
      >
        {TABS.map((tab) => (
          <Tab
            key={tab.path}
            label={tab.label}
            value={tab.path}
            component={RouterLink}
            to={tab.path}
          />
        ))}
      </Tabs>

      <Suspense fallback={<LoadingState label="Loading…" />}>
        <Outlet />
      </Suspense>
    </PageContainer>
  );
}

export default SettingsLayout;
