import React, { useState } from 'react';
import { NavLink, useLocation, Outlet } from 'react-router-dom';
import { getUserAvatarUrl } from '../utils/avatar';

const adminNavItems = [
  { path: '/admin', label: 'Overview', icon: 'dashboard', section: 'Platform' },
  { path: '/admin/users', label: 'Users', icon: 'people', section: 'Management' },
  { path: '/admin/employers', label: 'Companies', icon: 'business', section: 'Management' },
  { path: '/admin/health', label: 'System Health', icon: 'monitor_heart', section: 'Operations' },
  { path: '/admin/audit', label: 'Audit Trail', icon: 'history', section: 'Operations' },
  { path: '/admin/abuse', label: 'Abuse Reports', icon: 'report', section: 'Moderation' },
  { path: '/admin/data-retention', label: 'Data Retention', icon: 'schedule', section: 'Moderation' },
];

const sectionOrder = ['Platform', 'Management', 'Operations', 'Moderation'];

export default function AdminLayout({ user, onLogout }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const location = useLocation();

  const groupedItems = sectionOrder.map(section => ({
    section,
    items: adminNavItems.filter(item => item.section === section)
  }));

  const handleLogout = () => {
    onLogout();
    setMobileSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Mobile Overlay */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar - Fixed/Sticky */}
      <aside
        className={`fixed top-0 left-0 z-50 h-screen bg-surface-container-lowest border-r border-surface-container-high transition-all duration-300 flex flex-col ${
          sidebarOpen ? 'w-64' : 'w-20'
        } ${mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Logo & Toggle */}
        <div className="flex items-center justify-between h-14 px-3 border-b border-surface-container-high">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-primary text-secondary-container shadow-[0_2px_10px_rgba(0,27,14,0.18)] shrink-0">
              <span className="material-symbols-outlined text-[22px]">security</span>
            </span>
            {sidebarOpen && (
              <div className="flex flex-col min-w-0">
                <span className="font-headline-sm text-base font-bold tracking-tight text-primary truncate">
                  Jobify<span className="text-secondary-container">2.0</span>
                </span>
                <span className="text-[8px] uppercase font-bold tracking-widest text-on-surface-variant -mt-0.5 truncate">
                  Admin Console
                </span>
              </div>
            )}
          </div>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low transition-colors"
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            <span className="material-symbols-outlined text-xl">
              {sidebarOpen ? 'chevron_left' : 'chevron_right'}
            </span>
          </button>
        </div>

        {/* Navigation - Scrollable */}
        <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-1" role="navigation" aria-label="Admin navigation">
          {groupedItems.map((group) => (
            <div key={group.section} className="space-y-0.5">
              {sidebarOpen && (
                <div className="px-2 py-1">
                  <span className="text-[8px] font-bold uppercase tracking-wider text-on-surface-variant/60">
                    {group.section}
                  </span>
                </div>
              )}
              {group.items.map((item) => {
                const isActive = location.pathname === item.path || 
                  (item.path !== '/admin' && location.pathname.startsWith(item.path));
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileSidebarOpen(false)}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-all duration-200 group ${
                      isActive
                        ? 'bg-primary text-secondary-container shadow-[0_4px_16px_-8px_rgba(0,27,14,0.6)]'
                        : 'text-on-surface-variant hover:text-primary hover:bg-surface-container-low'
                    }`}
                    title={sidebarOpen ? undefined : item.label}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="material-symbols-outlined text-lg shrink-0">
                      {item.icon}
                    </span>
                    {sidebarOpen && <span className="truncate">{item.label}</span>}
                    {isActive && sidebarOpen && (
                      <span className="ml-auto w-1.5 h-1.5 rounded-full bg-secondary-container" />
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* User Section */}
        <div className="px-2 py-2 border-t border-surface-container-high">
          {sidebarOpen ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 p-1.5 rounded-lg bg-surface-container-low">
                <img
                  src={getUserAvatarUrl(user)}
                  alt=""
                  className="w-8 h-8 rounded-full object-contain ring-2 ring-primary/10 bg-surface-container"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-primary truncate">{user?.full_name || 'Admin'}</p>
                  <p className="text-[9px] text-on-surface-variant font-medium">System Administrator</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm font-medium text-on-surface-variant hover:text-rose-600 hover:bg-rose-50 transition-colors"
              >
                <span className="material-symbols-outlined text-lg">logout</span>
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <img
                src={getUserAvatarUrl(user)}
                alt=""
                className="w-8 h-8 rounded-full object-contain ring-2 ring-primary/10 bg-surface-container"
              />
              <button
                onClick={handleLogout}
                className="p-1.5 rounded-lg text-on-surface-variant hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title="Sign Out"
              >
                <span className="material-symbols-outlined text-lg">logout</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Menu Toggle Button (only visible on mobile when sidebar closed) */}
      {!mobileSidebarOpen && (
        <button
          onClick={() => setMobileSidebarOpen(true)}
          className="lg:hidden fixed bottom-6 left-6 z-50 p-3 rounded-full bg-primary text-secondary-container shadow-xl min-w-[48px] min-h-[48px]"
          aria-label="Open menu"
        >
          <span className="material-symbols-outlined text-3xl">menu</span>
        </button>
      )}

      {/* Main Content */}
      <main className={`flex-1 min-w-0 transition-all duration-300 ${
        sidebarOpen ? 'lg:ml-64' : 'lg:ml-20'
      }`}>
        {/* Top Bar - Fixed */}
        <header className={`fixed top-0 left-0 right-0 z-30 h-14 bg-surface/95 backdrop-blur-xl border-b border-surface-container-high/60 shadow-[0_1px_12px_rgba(20,48,34,0.04)] transition-all duration-300 ${
          sidebarOpen ? 'lg:ml-64' : 'lg:ml-20'
        }`}>
          <div className="h-full w-full px-4 sm:px-6 lg:px-8 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low transition-colors"
                aria-label="Open menu"
              >
                <span className="material-symbols-outlined text-xl">menu</span>
              </button>
              <div>
                <h1 className="font-headline-md text-lg font-bold text-primary">Admin Console</h1>
                <p className="text-xs text-on-surface-variant">System administration & monitoring</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex flex-col items-end">
                <span className="font-label-sm text-sm font-semibold text-on-surface">{user?.full_name}</span>
                <span className="text-[10px] text-on-surface-variant font-medium">System Administrator</span>
              </div>
              <img
                src={getUserAvatarUrl(user)}
                alt=""
                className="w-7 h-7 rounded-full object-contain ring-2 ring-primary/10 cursor-pointer bg-surface-container-low"
              />
            </div>
          </div>
        </header>

        {/* Page Content - starts right after sidebar */}
        <div className="pt-14 pb-6 px-4 sm:px-6 lg:px-6 w-full">
          <Outlet />
        </div>
      </main>
    </div>
  );
}