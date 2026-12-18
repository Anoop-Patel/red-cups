import {
  CalendarDays,
  ChartColumn,
  House,
  LayoutDashboard,
  Receipt,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { ROUTES } from '@/config/constants';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  mobileIcon?: LucideIcon;
  mobileLabel?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', mobileLabel: 'Home', to: ROUTES.dashboard, icon: LayoutDashboard, mobileIcon: House },
  { label: 'Guests', to: ROUTES.guests, icon: Users },
  { label: 'Payments', to: ROUTES.payments, icon: Wallet },
  { label: 'Events', to: ROUTES.events, icon: CalendarDays },
  { label: 'Receipts', to: ROUTES.receipts, icon: Receipt },
  { label: 'Reports', to: ROUTES.reports, icon: ChartColumn },
  { label: 'Settings', to: ROUTES.settings, icon: Settings },
];

/** Bottom navigation on phones: first four + "More" */
export const MOBILE_PRIMARY = NAV_ITEMS.slice(0, 4);
export const MOBILE_MORE = NAV_ITEMS.slice(4);

export const isActivePath = (pathname: string, to: string) =>
  to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);
