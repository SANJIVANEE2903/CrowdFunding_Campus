import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, Menu, X, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

interface DashboardLayoutProps {
  title: string;
  subtitle: string;
  navItems: SidebarNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  topAction?: React.ReactNode;
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  title,
  subtitle,
  navItems,
  activeTab,
  onSelectTab,
  topAction,
  children,
}) => {
  const { profile, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#DED5C5]">
      <div className="px-6 py-5 border-b border-[#DED5C5] flex items-center justify-between">
        <Link to="/" className="font-editorial text-xl font-bold text-[#183D32]">
          CampusCause
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1 text-[#292D29]"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-5 py-4 border-b border-[#DED5C5]/70">
        <div className="text-xs text-[#292D29]/60">{subtitle}</div>
        <div className="text-sm font-semibold text-[#292D29] truncate mt-0.5">
          {profile?.fullName}
        </div>
        <div className="text-xs text-[#292D29]/65 truncate">{profile?.email}</div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = item.id === activeTab;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#183D32] text-white'
                  : 'text-[#292D29]/80 hover:bg-[#F5F1E8] hover:text-[#183D32]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded ${
                    active ? 'bg-white/20 text-white' : 'bg-[#D77B4A]/15 text-[#D77B4A]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#DED5C5] space-y-2">
        <Link
          to="/explore"
          className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#183D32] hover:bg-[#F5F1E8] rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Explore Public Site</span>
        </Link>
        <button
          type="button"
          onClick={() => logout()}
          className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#292D29]/80 hover:bg-[#F5F1E8] rounded-lg cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F1E8] text-[#292D29]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#F5F1E8]/95 backdrop-blur-sm border-b border-[#DED5C5] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-[#DED5C5]/40 cursor-pointer"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-[#292D29]/60 truncate">
                {subtitle} / {navItems.find((i) => i.id === activeTab)?.label || title}
              </div>
              <h1 className="font-editorial text-lg font-semibold text-[#183D32] truncate">
                {title}
              </h1>
            </div>
          </div>
          {topAction && <div className="shrink-0">{topAction}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
