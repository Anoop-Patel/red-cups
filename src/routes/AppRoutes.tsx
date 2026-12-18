import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { LoadingState } from '@/components/States';
import { DataProvider } from '@/context/DataContext';
import { PaymentFlowProvider } from '@/context/PaymentFlowContext';
import { AdminLayout } from '@/layouts/AdminLayout';
import { ProtectedRoute } from './ProtectedRoute';

const LoginPage = lazy(() => import('@/pages/Auth/LoginPage'));
const VerifyPage = lazy(() => import('@/pages/Verify/VerifyPage'));
const DashboardPage = lazy(() => import('@/pages/Dashboard/DashboardPage'));
const GuestsPage = lazy(() => import('@/pages/Guests/GuestsPage'));
const GuestFormPage = lazy(() => import('@/pages/Guests/GuestFormPage'));
const GuestDetailsPage = lazy(() => import('@/pages/Guests/GuestDetailsPage'));
const PaymentsPage = lazy(() => import('@/pages/Payments/PaymentsPage'));
const EventsPage = lazy(() => import('@/pages/Events/EventsPage'));
const ReceiptsPage = lazy(() => import('@/pages/Receipts/ReceiptsPage'));
const ReceiptDetailsPage = lazy(() => import('@/pages/Receipts/ReceiptDetailsPage'));
const ReportsPage = lazy(() => import('@/pages/Reports/ReportsPage'));
const SettingsPage = lazy(() => import('@/pages/Settings/SettingsPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

const page = (el: ReactNode) => <Suspense fallback={<LoadingState variant="page" rows={2} />}>{el}</Suspense>;

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={page(<LoginPage />)} />
      {/* Public: QR verification (works for door staff without logging in) */}
      <Route path="/verify/:token" element={page(<VerifyPage />)} />
      <Route element={<ProtectedRoute />}>
        <Route
          element={
            <DataProvider>
              <PaymentFlowProvider>
                <AdminLayout />
              </PaymentFlowProvider>
            </DataProvider>
          }
        >
          <Route index element={page(<DashboardPage />)} />
          <Route path="guests" element={page(<GuestsPage />)} />
          <Route path="guests/new" element={page(<GuestFormPage />)} />
          <Route path="guests/:id" element={page(<GuestDetailsPage />)} />
          <Route path="guests/:id/edit" element={page(<GuestFormPage />)} />
          <Route path="payments" element={page(<PaymentsPage />)} />
          <Route path="events" element={page(<EventsPage />)} />
          <Route path="receipts" element={page(<ReceiptsPage />)} />
          <Route path="receipts/:id" element={page(<ReceiptDetailsPage />)} />
          <Route path="reports" element={page(<ReportsPage />)} />
          <Route path="settings" element={page(<SettingsPage />)} />
          <Route path="*" element={page(<NotFoundPage />)} />
        </Route>
      </Route>
    </Routes>
  );
}
