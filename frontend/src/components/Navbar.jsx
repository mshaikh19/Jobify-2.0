import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { getUserAvatarUrl } from '../utils/avatar';

export default function Navbar({ 
  currentRole, 
  setRole, 
  onOpenPostJob,
  applicationsCount = 0,
  savedJobsCount = 0,
  unreadMessagesCount = 1,
  user = null,
  isAuthenticated = false,
  onLogout
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Close profile menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Admin users get a completely different layout - only sidebar (AdminLayout), no top nav
  if (isAuthenticated && user?.role === 'admin') {
    return null;
  }

  // Job Seeker 5 Primary Pages
  const seekerNavItems = [
    { id: '/dashboard', label: 'Hub Overview', icon: 'dashboard' },
    { id: '/jobs', label: 'Explore Jobs', icon: 'search' },
    { id: '/my-applications', label: 'My Applications', icon: 'send', badge: applicationsCount },
    { id: '/messages', label: 'Messages', icon: 'chat', hasUnread: unreadMessagesCount > 0 },
    { id: '/saved-jobs', label: 'Saved Jobs', icon: 'bookmark', badge: savedJobsCount },
  ];

  // Employer Primary Pages
  const employerNavItems = [
    { id: '/employer/dashboard', label: 'Recruiter Hub', icon: 'dashboard' },
    { id: '/employer/jobs', label: 'Job Postings', icon: 'work' },
    { id: '/employer/profile', label: 'Company Profile', icon: 'business' },
    { id: '/employer/ats', label: 'ATS Kanban', icon: 'view_kanban' },
    { id: '/employer/talent', label: 'Talent Pool', icon: 'groups' },
    { id: '/employer/team', label: 'Team', icon: 'groups' },
    { id: '/employer/screening', label: 'AI Screening', icon: 'psychology' },
    { id: '/employer/messages', label: 'Messages', icon: 'chat', hasUnread: unreadMessagesCount > 0 },
    { id: '/employer/data-retention', label: 'Data Retention', icon: 'schedule' },
  ];

  const getCurrentNavItems = () => {
    if (!isAuthenticated) {
      return currentRole === 'job_seeker' ? seekerNavItems.filter(item => item.id === '/jobs' || item.id === '/career-salary') 
        : employerNavItems.filter(item => item.id === '/employer/dashboard');
    }
    
    if (user?.role === 'employer') {
      return employerNavItems.filter(item => {
        if (item.id === '/employer/screening' && user?.role !== 'employer') return false;
        return true;
      });
    }
    return seekerNavItems;
  };

  const currentNavItems = getCurrentNavItems();

  const isTabActive = (itemId) => {
    if (location.pathname === itemId) return true;
    if (itemId === '/my-applications' && location.pathname === '/applications') return true;
    return false;
  };

  const handleNavClick = (path) => {
    navigate(path);
    setMobileMenuOpen(false);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-surface/95 backdrop-blur-xl border-b border-surface-container-high/60 shadow-[0_1px_12px_rgba(20,48,34,0.04)]">
      <div className="h-16 md:h-20 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 md:gap-4">
        
        {/* Brand Logo */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button 
            onClick={() => handleNavClick(user?.role === 'employer' ? '/employer/dashboard' : '/dashboard')}
            className="flex items-center gap-2.5 text-left group focus:outline-none cursor-pointer"
          >
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-primary text-secondary-container shadow-[0_2px_10px_rgba(0,27,14,0.18)] group-hover:scale-105 transition-transform">
              <span className="material-symbols-outlined text-[24px]">hub</span>
            </span>
            <div className="flex flex-col">
              <span className="font-headline-md text-xl font-bold tracking-tight text-primary flex items-center">
                Jobify<span className="text-secondary-container ml-0.5">2.0</span>
              </span>
              <span className="text-[10px] uppercase font-bold tracking-widest text-on-surface-variant -mt-1">
                Executive Talent
              </span>
            </div>
          </button>
        </div>

        {/* Desktop Navigation Links (centered) */}
        {currentNavItems.length > 0 && (
          <nav className="hidden lg:flex items-center justify-center gap-1 bg-surface-container-low px-3 py-1.5 rounded-full border border-surface-container-high flex-1 max-w-5xl mx-4">
            {currentNavItems.map(item => {
              const active = isTabActive(item.id);
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`relative px-3 py-1.5 rounded-full font-label-md text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer ${
                    active 
                      ? 'bg-surface-container-lowest text-primary shadow-xs' 
                      : 'text-on-surface-variant hover:text-primary hover:bg-surface-container-lowest/60'
                  }`}
                >
                  <span>{item.label}</span>

                  {item.badge !== undefined && item.badge > 0 && (
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      active ? 'bg-secondary-container text-on-secondary-fixed' : 'bg-surface-container-high text-on-surface-variant'
                    }`}>
                      {item.badge}
                    </span>
                  )}

                  {item.hasUnread && (
                    <span className="w-2 h-2 rounded-full bg-secondary-container animate-pulse"></span>
                  )}
                </button>
              );
            }            )}
          </nav>
        )}

          {/* Role & Workspace Switcher + CTAs */}
          <div className="flex items-center gap-3">
            
            {/* Quick Perspective Switcher - only when not authenticated */}
            {!isAuthenticated && (
              <div className="hidden sm:flex items-center gap-1 px-2 py-1 bg-surface-container rounded-full text-xs border border-surface-container-high">
                <span className="text-[11px] text-on-surface-variant px-1 font-medium">Role:</span>
                <button
                    onClick={() => {
                      setRole('job_seeker');
                      localStorage.setItem('jobify_form_role', 'job_seeker');
                      localStorage.removeItem('jobify_onboarding_step');
                      localStorage.removeItem('jobify_onboarding_form');
                    }}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    currentRole === 'job_seeker' 
                      ? 'bg-primary text-secondary-container shadow-xs' 
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Candidate
                </button>
                <button
                    onClick={() => {
                      setRole('employer');
                      localStorage.setItem('jobify_form_role', 'employer');
                      localStorage.removeItem('jobify_onboarding_step');
                      localStorage.removeItem('jobify_onboarding_form');
                    }}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    currentRole === 'employer' 
                      ? 'bg-primary text-secondary-container shadow-xs' 
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Employer
                </button>
              </div>
            )}

            {/* Action CTAs */}
          {isAuthenticated && user?.role === 'employer' ? (
            <button
              onClick={onOpenPostJob}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-secondary-container text-on-secondary-fixed font-label-md text-xs font-bold hover:bg-secondary-fixed-dim transition-all shadow-[0_4px_16px_rgba(204,242,26,0.3)] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add_circle</span>
              <span className="hidden sm:inline">Post a Job</span>
            </button>
          ) : !isAuthenticated && currentRole === 'employer' ? (
            <button
              onClick={() => handleNavClick('auth')}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-secondary-container text-on-secondary-fixed font-label-md text-xs font-bold hover:bg-secondary-fixed-dim transition-all shadow-[0_4px_16px_rgba(204,242,26,0.3)] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add_circle</span>
              <span className="hidden sm:inline">Post a Job</span>
            </button>
          ) : (
            <button
              onClick={() => handleNavClick('explore')}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-primary-container text-on-primary font-label-md text-xs font-semibold hover:bg-primary transition-all shadow-[0_4px_16px_rgba(204,242,26,0.15)] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">search</span>
              <span className="hidden sm:inline">Browse Roles</span>
            </button>
          )}

          {/* User Profile / Auth Toggle */}
          {isAuthenticated && user ? (
            <div className="flex items-center gap-3" ref={profileMenuRef}>
              <div className="hidden md:flex flex-col items-end">
                <span className="font-label-md text-xs font-semibold text-on-surface">{user.full_name}</span>
                <span className="text-[10px] text-on-surface-variant font-medium capitalize">{user.role.replace('_', ' ')}</span>
              </div>
              <div className="relative">
                <button
                  onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                  className="flex items-center gap-2 p-1 rounded-full hover:bg-surface-container transition-colors"
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="true"
                >
                  <img
                    src={getUserAvatarUrl(user)}
                    alt="Profile"
                    crossOrigin="anonymous"
                    onError={(e) => {
                      e.currentTarget.src = getUserAvatarUrl({ ...user, avatar_url: null });
                    }}
                    className="w-8 h-8 rounded-full object-contain ring-2 ring-primary/10 bg-surface-container-low"
                  />
                  <span className="material-symbols-outlined text-on-surface-variant">expand_more</span>
                </button>
                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-surface-container-lowest rounded-2xl border border-surface-container-high shadow-lg py-2 animate-fadeIn z-50">
                    <button
                      onClick={() => { navigate('/profile'); setProfileMenuOpen(false); setMobileMenuOpen(false); }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-low transition-colors"
                    >
                      <span className="material-symbols-outlined text-primary">person</span>
                      Profile
                    </button>
                    <hr className="my-2 border-surface-container-high" />
                    <button
                      onClick={() => { onLogout(); setProfileMenuOpen(false); }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <span className="material-symbols-outlined">logout</span>
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <button
              onClick={() => handleNavClick('auth')}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-primary-container text-on-primary font-label-md text-xs font-semibold hover:bg-primary transition-all shadow-[0_4px_16px_rgba(204,242,26,0.15)] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">login</span>
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}

          {/* Mobile Hamburger Toggle Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-full text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-2xl">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-surface-container-lowest border-b border-surface-container-high shadow-xl p-4 animate-fadeIn">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-surface-container-low">
            <span className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">
              {user?.role === 'job_seeker' ? 'Job Seeker Navigation' : 'Employer Navigation'}
            </span>
          </div>

          <div className="space-y-1">
            {currentNavItems.map(item => {
              const active = isTabActive(item.id);
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                    active
                      ? 'bg-primary text-secondary-container'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-primary'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-lg">{item.icon}</span>
                    <span>{item.label}</span>
                  </div>

                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed text-[10px]">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            }            )}

            {isAuthenticated && user?.role === 'job_seeker' && (
              <button
                onClick={() => { handleNavClick('/profile'); setMobileMenuOpen(false); }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold text-on-surface-variant hover:bg-surface-container-low hover:text-primary transition-colors"
              >
                <span className="material-symbols-outlined text-lg">person</span>
                <span>Profile</span>
              </button>
            )}

            {isAuthenticated && (
              <button
                onClick={() => { onLogout(); setMobileMenuOpen(false); }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors"
              >
                <span className="material-symbols-outlined text-lg">logout</span>
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}