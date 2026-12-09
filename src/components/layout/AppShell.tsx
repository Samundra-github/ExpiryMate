import React from 'react';
import {
  LayoutDashboard,
  Package,
  Grid2x2,
  Clock,
  AlertCircle,
  ShoppingCart,
  Settings,
  Plus,
  Bell,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { AppRoute, UserProfile } from '../../types';
import { Logo } from '../ui/Logo';

interface NavCounts {
  activeItems: number;
  expiringSoon: number;
  expired: number;
  shoppingRemaining: number;
  unreadNotifications: number;
}

interface AppShellProps {
  route: AppRoute;
  profile: UserProfile | null;
  counts: NavCounts;
  onNavigate: (route: AppRoute) => void;
  onOpenAddItem: () => void;
  onOpenNotifications: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const ROUTE_TITLES: Record<AppRoute, string> = {
  dashboard: 'Dashboard',
  items: 'My Items',
  categories: 'Categories',
  expiring: 'Expiring Soon',
  expired: 'Expired Items',
  shopping: 'Shopping List',
  settings: 'Settings',
};

export const AppShell: React.FC<AppShellProps> = ({
  route,
  profile,
  counts,
  onNavigate,
  onOpenAddItem,
  onOpenNotifications,
  onLogout,
  children,
}) => {
  const sidebarItems: {
    id: AppRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
    countTone?: 'default' | 'warn' | 'danger';
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'items', label: 'My Items', icon: Package, count: counts.activeItems },
    { id: 'categories', label: 'Categories', icon: Grid2x2 },
    {
      id: 'expiring',
      label: 'Expiring Soon',
      icon: Clock,
      count: counts.expiringSoon,
      countTone: counts.expiringSoon > 0 ? 'warn' : 'default',
    },
    {
      id: 'expired',
      label: 'Expired',
      icon: AlertCircle,
      count: counts.expired,
      countTone: counts.expired > 0 ? 'danger' : 'default',
    },
    {
      id: 'shopping',
      label: 'Shopping List',
      icon: ShoppingCart,
      count: counts.shoppingRemaining,
    },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const userInitials = (profile?.name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[252px] lg:fixed lg:inset-y-0 bg-white border-r border-[#E3E8E5] z-30">
        <div className="px-5 h-16 flex items-center border-b border-[#F1F4F2]">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-left cursor-pointer"
          >
            <Logo size="md" />
          </button>
        </div>

        <div className="px-4 pt-4 pb-2">
          <button
            type="button"
            onClick={onOpenAddItem}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2E7D5B] text-white text-sm font-medium hover:bg-[#246649] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>

        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto" aria-label="Main navigation">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const isActive = route === item.id;
            const countColor =
              item.countTone === 'danger'
                ? 'text-[#DC2626] font-semibold'
                : item.countTone === 'warn'
                  ? 'text-[#D97706] font-semibold'
                  : 'text-[#6E7B73]';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#EDF6F1] text-[#1F5B41] font-semibold'
                    : 'text-[#4B5650] hover:bg-[#F2F5F3] hover:text-[#181D1A] font-medium'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      isActive ? 'text-[#2E7D5B]' : 'text-[#6E7B73]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className={`text-xs font-mono tabular-nums ${countColor}`}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Account Footer */}
        <div className="p-3 border-t border-[#F1F4F2]">
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#F8FAF9]">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-[#EDF6F1] text-[#2E7D5B] text-xs font-bold flex items-center justify-center shrink-0">
                {userInitials}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#181D1A] truncate">
                  {profile?.name || 'Account'}
                </p>
                <p className="text-[11px] text-[#6E7B73] truncate">{profile?.email || ''}</p>
              </div>
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7B73] hover:text-[#DC2626] hover:bg-white transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[252px] flex flex-col min-w-0">
        {/* Top Context Header (compact on mobile to preserve >=85% scroll viewport) */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur-sm border-b border-[#E3E8E5] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                aria-label="Go to Dashboard"
                className="cursor-pointer"
              >
                <Logo size="sm" showWordmark={false} />
              </button>
            </div>
            <div className="flex items-center gap-2 min-w-0 text-sm">
              <span className="hidden lg:inline text-[#6E7B73] whitespace-nowrap">ExpiryMate</span>
              <span className="hidden lg:inline text-[#CFD7D2]" aria-hidden="true">
                /
              </span>
              <h1 className="text-base lg:text-sm font-semibold text-[#181D1A] truncate">
                {ROUTE_TITLES[route]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Mobile quick link to Shopping List when not on it */}
            <button
              type="button"
              onClick={() => onNavigate('shopping')}
              aria-label="Shopping List"
              className={`lg:hidden relative min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                route === 'shopping'
                  ? 'bg-[#EDF6F1] text-[#2E7D5B]'
                  : 'text-[#4B5650] hover:bg-[#F2F5F3]'
              }`}
            >
              <ShoppingCart className="w-[18px] h-[18px]" />
              {counts.shoppingRemaining > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#181D1A] text-white text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                  {counts.shoppingRemaining > 9 ? '9+' : counts.shoppingRemaining}
                </span>
              )}
            </button>

            {/* In-App Notifications Trigger */}
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={`Reminders (${counts.unreadNotifications} unread)`}
              className="relative min-w-[40px] min-h-[40px] rounded-xl border border-[#E3E8E5] bg-white hover:bg-[#F2F5F3] text-[#4B5650] hover:text-[#181D1A] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-[18px] h-[18px]" />
              {counts.unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#2E7D5B] text-white text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                  {counts.unreadNotifications > 9 ? '9+' : counts.unreadNotifications}
                </span>
              )}
            </button>

            {/* Desktop Primary CTA */}
            <button
              type="button"
              onClick={onOpenAddItem}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2E7D5B] text-white text-sm font-medium hover:bg-[#246649] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Item
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E3E8E5] pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 cursor-pointer ${
              route === 'dashboard' ? 'text-[#2E7D5B]' : 'text-[#6E7B73]'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[10px] font-medium whitespace-nowrap">Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('items')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 cursor-pointer ${
              route === 'items' || route === 'categories' ? 'text-[#2E7D5B]' : 'text-[#6E7B73]'
            }`}
          >
            <Package className="w-5 h-5" />
            <span className="text-[10px] font-medium whitespace-nowrap">Items</span>
          </button>

          {/* Prominent Central Add Item Button */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={onOpenAddItem}
              aria-label="Add new item"
              className="w-12 h-12 -mt-4 rounded-2xl bg-[#2E7D5B] text-white shadow-md flex items-center justify-center hover:bg-[#246649] active:scale-[0.97] transition-transform cursor-pointer"
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('expiring')}
            className={`relative flex flex-col items-center justify-center min-h-[44px] gap-0.5 cursor-pointer ${
              route === 'expiring' || route === 'expired' ? 'text-[#2E7D5B]' : 'text-[#6E7B73]'
            }`}
          >
            <Clock className="w-5 h-5" />
            <span className="text-[10px] font-medium whitespace-nowrap">Expiring</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 cursor-pointer ${
              route === 'settings' ? 'text-[#2E7D5B]' : 'text-[#6E7B73]'
            }`}
          >
            <UserIcon className="w-5 h-5" />
            <span className="text-[10px] font-medium whitespace-nowrap">Profile</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
