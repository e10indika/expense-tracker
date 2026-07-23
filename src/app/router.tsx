import { lazy } from 'react';
import { createHashRouter } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { RouteErrorBoundary } from '@/components/feedback/ErrorState';
import { ROUTES } from '@/constants/routes';

const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));
const ExpensesPage = lazy(() => import('@/features/expenses/pages/ExpensesPage'));
const CategoriesPage = lazy(() => import('@/features/categories/pages/CategoriesPage'));
const PaymentMethodsPage = lazy(
  () => import('@/features/paymentMethods/pages/PaymentMethodsPage'),
);
const AnalyticsPage = lazy(() => import('@/features/analytics/pages/AnalyticsPage'));
const ExpenseGridPage = lazy(() => import('@/features/grid/pages/ExpenseGridPage'));
const SettingsPage = lazy(() => import('@/features/settings/pages/SettingsPage'));
const NotFoundPage = lazy(() => import('@/features/shared/pages/NotFoundPage'));

export const router = createHashRouter([
  {
    element: <AppLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: ROUTES.expenses, element: <ExpensesPage /> },
      { path: ROUTES.categories, element: <CategoriesPage /> },
      { path: ROUTES.paymentMethods, element: <PaymentMethodsPage /> },
      { path: ROUTES.analytics, element: <AnalyticsPage /> },
      { path: ROUTES.grid, element: <ExpenseGridPage /> },
      { path: ROUTES.settings, element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
