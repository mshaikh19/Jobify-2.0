import React, { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { notificationsAPI } from '../../services/api';
import { useNotificationSocket } from '../../hooks/useNotificationSocket';

function formatWhen(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString();
}

function statusLabel(status, eventType) {
  const labels = {
    applied: 'Applied',
    reviewed: 'Under Review',
    interviewing: 'Interviewing',
    accepted: 'Offer Extended',
    rejected: 'Not Selected',
    withdrawn: 'Withdrawn',
  };
  if (eventType === 'withdrawal') {
    return 'Withdrawn';
  }
  return labels[status] || 'Applied';
}

export default function MyApplicationsPage({ 
  applications, 
  onNavigate, 
  onWithdrawApplication, 
  onOpenMessage,
  onRespondToInterview,
  user,
}) {
  const { showSuccess, showError } = useToast();
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMeetingApp, setActiveMeetingApp] = useState(null);
  const [withdrawingId, setWithdrawingId] = useState(null);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [availabilityApp, setAvailabilityApp] = useState(null);
  const [availabilitySlots, setAvailabilitySlots] = useState('');
  const [availabilityMessage, setAvailabilityMessage] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const { lastNotification } = useNotificationSocket(user?.id ? localStorage.getItem('jobify_token') : null);

  useEffect(() => {
    let cancelled = false;
    notificationsAPI
      .list({ limit: 5 })
      .then((res) => {
        if (cancelled) return;
        setNotifications(res.data?.items || []);
        setUnreadCount(res.data?.unread_count || 0);
      })
      .catch(() => {
        // Notifications are supplementary; the application record is canonical.
      });
    return () => { cancelled = true; };
  }, [applications.length]);

  // Handle real-time notifications from socket
  useEffect(() => {
    if (lastNotification) {
      console.log('New real-time notification:', lastNotification);
      // Add to notifications list (deduplicate by dedupe_key if needed)
      setNotifications((prev) => {
        const exists = prev.some(n => n.dedupe_key === lastNotification.dedupe_key);
        if (exists) return prev;
        return [lastNotification, ...prev].slice(0, 5);
      });
      setUnreadCount((count) => count + 1);
    }
  }, [lastNotification]);

  const markNotificationRead = async (id) => {
    try {
      await notificationsAPI.markRead(id);
      setNotifications((items) => items.map((item) => (
        item.id === id ? { ...item, read_at: new Date().toISOString() } : item
      )));
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch {
      showError('Could not mark the update as read.');
    }
  };

  const filtered = applications.filter(app => {
    const matchesFilter = filterStatus === 'all' || app.status === filterStatus;
    const matchesSearch = !searchQuery ||
      app.job_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.company_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (app.id && app.id.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

  const stages = [
    { key: 'applied', label: '1. Applied', icon: 'send' },
    { key: 'reviewed', label: '2. Under Review', icon: 'find_in_page' },
    { key: 'interviewing', label: '3. Interview Loop', icon: 'video_chat' },
    { key: 'accepted', label: '4. Offer / Accepted', icon: 'verified' }
  ];

  const totalCount = applications.length;
  const interviewingCount = applications.filter(a => a.status === 'interviewing').length;
  const reviewedCount = applications.filter(a => a.status === 'reviewed').length;
  const offerCount = applications.filter(a => a.status === 'accepted').length;
  const withdrawnCount = applications.filter(a => a.status === 'withdrawn').length;

  return (
    <div className="w-full pt-24 pb-16 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 animate-fadeIn">
      
      {/* Top Header & Context */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-surface-container-high/60">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/20 text-on-secondary-container text-xs font-bold uppercase tracking-wider mb-2">
            <span className="w-2 h-2 rounded-full bg-secondary-container animate-pulse"></span>
            Real-Time ATS Synchronization
          </div>
          <h1 className="font-headline-lg text-2xl sm:text-3xl text-primary font-bold">
            My Applications
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-1 max-w-2xl">
            Live status of your executive candidacy mirrored directly from internal corporate recruitment pipelines.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary-container text-on-primary text-xs font-bold hover:bg-primary transition-all shadow-sm"
          >
            <span className="material-symbols-outlined text-base">search</span>
            <span>Explore More Roles</span>
          </button>
        </div>
      </div>

      {/* Privacy-safe updates: titles and bodies come from the server and never
          include reviewer identities or internal deliberation. */}
      {notifications.length > 0 && (
        <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-surface-container-high/60">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-lg">notifications</span>
              <h2 className="text-sm font-bold text-primary">Recent updates</h2>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed text-[10px] font-bold">
                  {unreadCount} new
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => notificationsAPI.markAllRead().then(() => {
                setNotifications([]);
                setUnreadCount(0);
              }).catch(() => showError('Could not clear updates.'))}
              className="text-[11px] font-bold text-on-surface-variant hover:text-primary"
            >
              Mark all read
            </button>
          </div>
          <ul className="divide-y divide-surface-container-high/50">
            {notifications.slice(0, 4).map((item) => (
              <li key={item.id} className="px-5 py-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className={`text-xs ${item.read_at ? 'font-semibold text-on-surface-variant' : 'font-bold text-primary'}`}>
                    {item.title}
                  </p>
                  {item.body && <p className="text-[11px] text-on-surface-variant mt-0.5">{item.body}</p>}
                  <p className="text-[10px] text-outline mt-1">{formatWhen(item.created_at)}</p>
                </div>
                {!item.read_at && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(item.id)}
                    className="text-[10px] font-bold text-primary hover:underline shrink-0"
                  >
                    Mark read
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* KPI Highlights Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        <div 
          onClick={() => setFilterStatus('all')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'all' 
              ? 'bg-surface-container-lowest border-primary shadow-sm ring-1 ring-primary/20' 
              : 'bg-surface-container-lowest border-surface-container-high hover:border-primary/40'
          }`}
        >
          <div className="flex items-center justify-between text-on-surface-variant mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Active</span>
            <span className="material-symbols-outlined text-primary text-xl">all_inbox</span>
          </div>
          <div className="text-2xl font-bold text-primary">{totalCount}</div>
          <span className="text-[11px] text-on-surface-variant mt-1 block">Live candidacies</span>
        </div>

        <div 
          onClick={() => setFilterStatus('interviewing')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'interviewing' 
              ? 'bg-surface-container-lowest border-secondary shadow-sm ring-1 ring-secondary/30' 
              : 'bg-surface-container-lowest border-surface-container-high hover:border-secondary/40'
          }`}
        >
          <div className="flex items-center justify-between text-on-surface-variant mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">Interview Loops</span>
            <span className="material-symbols-outlined text-secondary text-xl">video_camera_front</span>
          </div>
          <div className="text-2xl font-bold text-secondary">{interviewingCount}</div>
          <span className="text-[11px] text-secondary font-semibold mt-1 block">Rounds scheduled</span>
        </div>

        <div 
          onClick={() => setFilterStatus('reviewed')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'reviewed' 
              ? 'bg-surface-container-lowest border-primary shadow-sm ring-1 ring-primary/20' 
              : 'bg-surface-container-lowest border-surface-container-high hover:border-primary/40'
          }`}
        >
          <div className="flex items-center justify-between text-on-surface-variant mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Under Review</span>
            <span className="material-symbols-outlined text-primary text-xl">find_in_page</span>
          </div>
          <div className="text-2xl font-bold text-primary">{reviewedCount}</div>
          <span className="text-[11px] text-on-surface-variant mt-1 block">Hiring committee screen</span>
        </div>

        <div 
          onClick={() => setFilterStatus('accepted')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'accepted' 
              ? 'bg-surface-container-lowest border-primary shadow-sm ring-1 ring-secondary-container' 
              : 'bg-surface-container-lowest border-surface-container-high hover:border-secondary-container'
          }`}
        >
          <div className="flex items-center justify-between text-on-surface-variant mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary">Offers Received</span>
            <span className="material-symbols-outlined text-secondary text-xl">verified</span>
          </div>
          <div className="text-2xl font-bold text-primary">{offerCount}</div>
          <span className="text-[11px] text-on-surface-variant mt-1 block">Ready for signature</span>
        </div>
      </div>

      {/* Search & Filter Nav */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-2 bg-surface-container-lowest rounded-2xl border border-surface-container-high shadow-xs">
        {/* Search */}
        <div className="flex items-center gap-2 px-3 py-2 flex-1">
          <span className="material-symbols-outlined text-primary-container text-xl">search</span>
          <input
            type="text"
            placeholder="Search applications by role title, company, or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-xs text-on-surface focus:outline-none placeholder:text-outline font-medium"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="text-on-surface-variant hover:text-on-surface">
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1 flex-wrap pb-1 md:px-2">
          {[
            { id: 'all', label: 'All' },
            { id: 'interviewing', label: `Interviews (${interviewingCount})` },
            { id: 'reviewed', label: `Review (${reviewedCount})` },
            { id: 'applied', label: 'Applied' },
            { id: 'accepted', label: `Offers (${offerCount})` },
            { id: 'rejected', label: 'Archived' },
            { id: 'withdrawn', label: `Withdrawn (${withdrawnCount})` }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                filterStatus === tab.id
                  ? 'bg-primary text-secondary-container shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Applications Feed */}
      <div className="space-y-6">
        {filtered.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-2xl p-12 text-center border border-surface-container-high shadow-xs">
            <span className="material-symbols-outlined text-5xl text-on-surface-variant/60 mb-3">folder_open</span>
            <h3 className="font-headline-sm text-lg font-bold text-primary">No Applications Found</h3>
            <p className="text-xs text-on-surface-variant mt-1 mb-6 max-w-md mx-auto">
              {searchQuery || filterStatus !== 'all' 
                ? "No applications matched your active search or filter criteria. Try resetting them." 
                : "You haven't submitted any applications yet. Explore top executive circulars and fast-track your candidacy."}
            </p>
            <button
              onClick={() => { setSearchQuery(''); setFilterStatus('all'); onNavigate('explore'); }}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed text-xs font-bold transition-all shadow-xs"
            >
              <span className="material-symbols-outlined text-base">search</span>
              <span>Browse Open Opportunities</span>
            </button>
          </div>
        ) : (
          filtered.map((app) => {
            const currentStageIndex = stages.findIndex(s => s.key === app.status);
            const isOffer = app.status === 'accepted';
            const isInterview = app.status === 'interviewing';
            const isRejected = app.status === 'rejected';
            const isWithdrawn = app.status === 'withdrawn';
            const isClosed = isRejected || isWithdrawn || isOffer;
            const latestInterview = [...(app.interviews || [])]
              .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0] || null;
            const feedback = app.feedback || [];
            const history = app.status_history || [];
            const nextStep = app.next_step;

            return (
              <div
                key={app.id}
                className="bg-surface-container-lowest rounded-2xl p-6 sm:p-7 border border-surface-container-high/80 shadow-xs hover:shadow-md transition-all space-y-6"
              >
                {/* Header Information */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-13 h-13 rounded-2xl bg-primary-container text-secondary-container flex items-center justify-center font-bold text-xl shrink-0 shadow-sm">
                      {app.company_name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className="font-headline-sm text-lg font-bold text-primary">
                          {app.job_title}
                        </h3>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                          isOffer
                            ? 'bg-secondary-container text-on-secondary-fixed'
                            : isInterview
                            ? 'bg-secondary/15 text-secondary'
                            : isWithdrawn
                            ? 'bg-amber-100 text-amber-800'
                            : isRejected
                            ? 'bg-surface-container-high text-on-surface-variant'
                            : 'bg-primary-container/10 text-primary'
                        }`}>
                          {statusLabel(app.status)}
                        </span>
                      </div>
                      
                      <p className="text-xs text-on-surface-variant font-medium">
                        {app.company_name} • Application Ref: <code className="font-mono text-primary font-bold">{app.id}</code>
                      </p>

                      <div className="flex items-center gap-4 text-[11px] text-on-surface-variant mt-1.5 flex-wrap">
                        <span className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-sm">calendar_month</span>
                          Submitted {new Date(app.applied_at || app.created_at).toLocaleDateString()}
                        </span>
                        {app.current_stage_name && (
                          <span className="flex items-center gap-1">
                            <span className="material-symbols-outlined text-sm">flag</span>
                            {app.current_stage_name}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-sm">description</span>
                          {app.resume_url ? 'Resume attached' : 'Profile application'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Top Actions */}
                  <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                    <button
                      onClick={() => onOpenMessage ? onOpenMessage(app.company_name) : onNavigate('messages')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container hover:bg-surface-container-high text-xs font-bold text-primary transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-sm">chat</span>
                      <span>Message Recruiter</span>
                    </button>
                    
                    {!isClosed && (
                      <button
                        onClick={() => { setWithdrawingId(app.id); setWithdrawReason(''); }}
                        className="text-on-surface-variant hover:text-rose-600 p-2 rounded-full transition-colors cursor-pointer"
                        title="Withdraw Application"
                      >
                        <span className="material-symbols-outlined text-lg">delete_sweep</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Visual ATS Stepper */}
                <div className="bg-surface-container-low p-5 rounded-2xl border border-surface-container-high/60">
                  <div className="grid grid-cols-4 gap-2 relative">
                    {stages.map((stage, idx) => {
                      const isPassed = !isClosed && currentStageIndex >= idx;
                      const isCurrent = app.status === stage.key;

                      return (
                        <div key={stage.key} className="flex flex-col items-center text-center">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all mb-2 shadow-xs ${
                              isCurrent
                                ? 'bg-secondary-container text-on-secondary-fixed ring-4 ring-secondary-container/30 scale-105'
                                : isPassed
                                ? 'bg-primary text-secondary-container'
                                : 'bg-surface-container-high text-on-surface-variant'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              {isPassed ? 'check' : stage.icon}
                            </span>
                          </div>
                          <span className={`text-[11px] font-semibold leading-tight ${
                            isCurrent ? 'text-primary font-bold' : 'text-on-surface-variant'
                          }`}>
                            {stage.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* The server decides what the candidate may see next; this
                    banner never includes reviewer notes or internal scores. */}
                {nextStep && (
                  <div className={`p-4 rounded-2xl border flex items-start gap-3 ${
                    nextStep.action_required
                      ? 'bg-amber-50 border-amber-200'
                      : 'bg-surface-container-low border-surface-container-high/60'
                  }`}>
                    <span className={`material-symbols-outlined text-lg shrink-0 ${
                      nextStep.action_required ? 'text-amber-700' : 'text-primary'
                    }`}>
                      {nextStep.action_required ? 'assignment_late' : 'info'}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-xs font-bold ${nextStep.action_required ? 'text-amber-900' : 'text-primary'}`}>
                        {nextStep.label}
                      </p>
                      {nextStep.detail && (
                        <p className="text-[11px] text-on-surface-variant mt-0.5">{nextStep.detail}</p>
                      )}
                      {isWithdrawn && app.retention_until && (
                        <p className="text-[10px] text-on-surface-variant mt-1">
                          Retained until {new Date(app.retention_until).toLocaleDateString()} (12-month retention policy).
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {isInterview && (
                  <div className="p-5 rounded-2xl bg-secondary-container/15 border border-secondary-container/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-fixed flex items-center justify-center font-bold shrink-0">
                        <span className="material-symbols-outlined text-xl">event_available</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-secondary tracking-wider block">
                          {latestInterview?.stage_name || 'Interview'}
                          {latestInterview?.reminder_due ? ' · Reminder' : ''}
                        </span>
                        <h4 className="text-sm font-bold text-primary mt-0.5">
                          {latestInterview?.scheduled_at
                            ? formatWhen(latestInterview.scheduled_at)
                            : latestInterview
                            ? 'Waiting for a confirmed time'
                            : 'The hiring team will share details shortly'}
                        </h4>
                        {latestInterview && (
                          <p className="text-[11px] text-on-surface-variant mt-1">
                            {latestInterview.duration_minutes} minutes · {latestInterview.mode}
                            {latestInterview.interviewer_names?.length
                              ? ` · Panel: ${latestInterview.interviewer_names.join(', ')}`
                              : ''}
                          </p>
                        )}
                        {latestInterview?.note && (
                          <p className="text-[11px] text-on-surface-variant mt-1">{latestInterview.note}</p>
                        )}
                        {latestInterview?.candidate_slots?.length > 0 && (
                          <p className="text-[11px] text-on-surface-variant mt-1">
                            Your availability: {latestInterview.candidate_slots.map(formatWhen).join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>

                    {latestInterview && ['proposed', 'scheduled'].includes(latestInterview.status) && (
                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        {latestInterview.action_required && latestInterview.scheduled_at && (
                          <button
                            onClick={() => onRespondToInterview?.(app.id, latestInterview.id, { action: 'accept' })}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed font-bold text-xs shadow-xs transition-all cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-sm">check_circle</span>
                            <span>Confirm time</span>
                          </button>
                        )}
                        <button
                          onClick={() => { setAvailabilityApp({ app, interview: latestInterview }); setAvailabilitySlots(''); setAvailabilityMessage(''); }}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-surface-container hover:bg-surface-container-high text-primary font-bold text-xs transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-sm">edit_calendar</span>
                          <span>Send availability</span>
                        </button>
                        {latestInterview.location && /^https?:\/\//i.test(latestInterview.location) && (
                          <button
                            onClick={() => setActiveMeetingApp({ ...app, interview: latestInterview })}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-primary-container text-on-primary font-bold text-xs shadow-xs transition-all cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-sm">video_call</span>
                            <span>Join room</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {isOffer && (
                  <div className="p-5 rounded-2xl bg-primary-container text-on-primary flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-fixed flex items-center justify-center font-bold shrink-0">
                        <span className="material-symbols-outlined text-xl">verified</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-secondary-container tracking-wider block">
                          Offer extended
                        </span>
                        <h4 className="text-sm font-bold text-on-primary mt-0.5">
                          Review the offer with your hiring contact
                        </h4>
                        <p className="text-[11px] text-on-primary-container mt-1">
                          The commercial terms are shared privately by the hiring team, not through the ATS.
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => onOpenMessage ? onOpenMessage(app.company_name) : onNavigate('messages')}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed font-bold text-xs shadow-xs transition-all shrink-0 cursor-pointer"
                    >
                      <span>Discuss offer</span>
                      <span className="material-symbols-outlined text-sm">arrow_forward</span>
                    </button>
                  </div>
                )}

                {feedback.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[10px] uppercase tracking-wider font-bold text-on-surface-variant">
                      Shared feedback
                    </h4>
                    {feedback.map((entry) => (
                      <div key={entry.id} className="text-xs bg-surface-container-low/70 p-4 rounded-xl border border-surface-container-high/60">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-primary">
                            {entry.stage_name || 'Interview feedback'}
                          </span>
                          {entry.score ? (
                            <span className="text-[10px] font-bold text-on-surface-variant">{entry.score}/5</span>
                          ) : null}
                        </div>
                        <p className="text-on-surface-variant mt-1">{entry.summary}</p>
                      </div>
                    ))}
                  </div>
                )}

                {history.length > 0 && (
                  <details className="rounded-xl border border-surface-container-high/60 bg-surface-container-low/50">
                    <summary className="cursor-pointer px-4 py-3 text-[11px] font-bold text-primary flex items-center gap-2">
                      <span className="material-symbols-outlined text-base">history</span>
                      Status history ({history.length})
                    </summary>
                    <ol className="px-4 pb-3 space-y-2">
                      {history.map((event) => (
                        <li key={event.id} className="text-[11px] text-on-surface-variant flex items-start gap-2">
                          <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                            event.event_type === 'withdrawal' ? 'bg-rose-500' : 'bg-primary'
                          }`}></span>
                          <span>
                            <span className={`font-bold ${event.event_type === 'withdrawal' ? 'text-rose-600' : 'text-primary'}`}>
                              {statusLabel(event.status, event.event_type)}
                            </span>
                            {' · '}{formatWhen(event.at)}
                            {event.note ? ` · ${event.note}` : ''}
                            {event.withdrawal_reason ? ` · Reason: ${event.withdrawal_reason}` : ''}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </details>
                )}

              </div>
            );
          })
        )}
      </div>

      {/* Video Meeting Simulation Modal */}
      {activeMeetingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-surface-container-lowest w-full max-w-lg rounded-3xl shadow-2xl border border-surface-container-high overflow-hidden">
            <div className="bg-primary-container p-6 text-on-primary flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-secondary-container tracking-wider block">Interview room</span>
                <h3 className="font-headline-sm text-base font-bold text-on-primary mt-0.5">{activeMeetingApp.interview?.stage_name || 'Interview'}</h3>
                <p className="text-xs text-on-primary-container">{activeMeetingApp.company_name} • {activeMeetingApp.job_title}</p>
              </div>
              <button onClick={() => setActiveMeetingApp(null)} className="text-on-primary-container hover:text-on-primary p-1">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="aspect-video bg-primary rounded-2xl overflow-hidden relative flex items-center justify-center">
                <div className="text-center text-on-primary">
                  <div className="w-16 h-16 rounded-full bg-surface-container-lowest/15 mx-auto flex items-center justify-center mb-2">
                    <span className="material-symbols-outlined text-3xl text-secondary-container">account_circle</span>
                  </div>
                  <p className="text-xs font-bold">{activeMeetingApp.seeker_name || 'Candidate'}</p>
                  <p className="text-[10px] text-on-primary-container">Camera & microphone check before joining</p>
                </div>
                <div className="absolute bottom-3 left-3 bg-primary-container/80 backdrop-blur-md px-2.5 py-1 rounded-full text-[10px] text-secondary-container font-bold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary-container animate-pulse"></span>
                  Ready to connect
                </div>
              </div>

              <div className="p-3 rounded-xl bg-surface-container-low text-xs text-on-surface-variant flex items-center justify-between gap-3">
                <span>Panel:</span>
                <span className="font-bold text-primary text-right">
                  {activeMeetingApp.interview?.interviewer_names?.length
                    ? activeMeetingApp.interview.interviewer_names.join(', ')
                    : 'Hiring team'}
                </span>
              </div>
            </div>

            <div className="p-4 bg-surface-container-low border-t border-surface-container-high flex items-center justify-end gap-3">
              <button 
                onClick={() => setActiveMeetingApp(null)} 
                className="px-4 py-2 rounded-full text-xs font-bold text-on-surface-variant hover:text-on-surface"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  const url = activeMeetingApp.interview?.location;
                  if (url) {
                    window.open(url, '_blank', 'noopener,noreferrer');
                  } else {
                    showError('The hiring team has not shared a meeting link yet.');
                  }
                  setActiveMeetingApp(null);
                }} 
                className="px-6 py-2 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed text-xs font-bold shadow-sm"
              >
                Open Interview Room
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Candidate availability modal */}
      {availabilityApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-surface-container-lowest w-full max-w-md rounded-3xl shadow-2xl border border-surface-container-high overflow-hidden">
            <div className="bg-primary-container p-6 text-on-primary">
              <span className="text-[10px] uppercase font-bold text-secondary-container tracking-wider block">
                Interview availability
              </span>
              <h3 className="font-headline-sm text-base font-bold mt-0.5">
                {availabilityApp.app.job_title}
              </h3>
              <p className="text-xs text-on-primary-container">{availabilityApp.app.company_name}</p>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  A time that works for you
                </label>
                <input
                  type="datetime-local"
                  value={availabilitySlots}
                  onChange={(event) => setAvailabilitySlots(event.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-surface-container-high text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
                <p className="text-[10px] text-on-surface-variant mt-1">
                  Times are interpreted in your local timezone.
                </p>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  Message (optional)
                </label>
                <textarea
                  rows={3}
                  value={availabilityMessage}
                  onChange={(event) => setAvailabilityMessage(event.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-surface-container-high text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  placeholder="Anything the hiring team should know?"
                />
              </div>
            </div>

            <div className="p-4 bg-surface-container-low border-t border-surface-container-high flex items-center justify-between gap-2">
              <button
                onClick={() => {
                  onRespondToInterview?.(
                    availabilityApp.app.id,
                    availabilityApp.interview.id,
                    { action: 'decline', message: availabilityMessage || undefined }
                  );
                  setAvailabilityApp(null);
                }}
                className="px-4 py-2 rounded-full text-xs font-bold text-rose-600 hover:bg-rose-50"
              >
                Decline
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setAvailabilityApp(null)}
                  className="px-4 py-2 rounded-full text-xs font-bold text-on-surface-variant hover:text-on-surface"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    const when = new Date(availabilitySlots);
                    if (!availabilitySlots || Number.isNaN(when.getTime())) {
                      showError('Choose a date and time first.');
                      return;
                    }
                    onRespondToInterview?.(
                      availabilityApp.app.id,
                      availabilityApp.interview.id,
                      {
                        action: 'propose',
                        slots: [when.toISOString()],
                        message: availabilityMessage || undefined,
                      }
                    );
                    setAvailabilityApp(null);
                    showSuccess('Your availability was sent to the hiring team.');
                  }}
                  className="px-5 py-2 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed text-xs font-bold shadow-sm"
                >
                  Send availability
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation for Withdraw */}
      {withdrawingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-surface-container-lowest max-w-sm w-full rounded-2xl p-6 shadow-2xl border border-surface-container-high space-y-4">
            <h3 className="font-bold text-base text-primary">Withdraw Application?</h3>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              The hiring team will be notified. Your application and its history stay available
              to you for 12 months before becoming eligible for deletion.
            </p>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Reason (optional)
              </label>
              <textarea
                rows={2}
                value={withdrawReason}
                onChange={(event) => setWithdrawReason(event.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-surface-container-high text-xs focus:ring-2 focus:ring-primary/20 focus:outline-none"
                placeholder="Accepted another offer, timing, etc."
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button 
                onClick={() => setWithdrawingId(null)}
                className="px-4 py-2 rounded-full text-xs font-bold text-on-surface-variant hover:text-on-surface"
              >
                Keep Active
              </button>
              <button 
                onClick={() => {
                  if (onWithdrawApplication) {
                    onWithdrawApplication(withdrawingId, withdrawReason || undefined);
                  }
                  setWithdrawingId(null);
                }}
                className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs"
              >
                Confirm Withdraw
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
