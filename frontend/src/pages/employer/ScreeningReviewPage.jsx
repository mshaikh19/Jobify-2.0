import React, { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { screeningAPI } from '../../services/api';
import ScreeningReportCard from '../../components/ScreeningReportCard';

export default function ScreeningReviewPage({ onNavigate }) {
  const { showSuccess, showError } = useToast();
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({
    pending_review: 0,
    approved: 0,
    rejected: 0,
    avg_score: 0,
    total_cost_usd: 0,
  });
  const [filters, setFilters] = useState({
    status: 'all',
    min_score: 0,
    max_score: 100,
  });

  useEffect(() => {
    fetchQueue();
    fetchStats();
  }, [filters]);

  const fetchQueue = async () => {
    setLoading(true);
    try {
      const res = await screeningAPI.getReviewQueue({
        status: filters.status !== 'all' ? filters.status : undefined,
        limit: 50,
        offset: 0,
      });
      setQueue(res.data || []);
    } catch (err) {
      showError('Failed to load review queue');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await screeningAPI.getStats();
      setStats(res.data || {});
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  };

  const handleApprove = async (applicationId) => {
    try {
      await screeningAPI.approve(applicationId);
      showSuccess('Report approved');
      fetchQueue();
      fetchStats();
    } catch (err) {
      showError('Failed to approve');
    }
  };

  const handleReject = async (applicationId) => {
    const reason = prompt('Please provide a reason for rejection:');
    if (!reason) return;
    try {
      await screeningAPI.reject(applicationId, reason);
      showSuccess('Candidate rejected');
      fetchQueue();
      fetchStats();
    } catch (err) {
      showError('Failed to reject');
    }
  };

  const handleRegenerate = async (applicationId) => {
    try {
      await screeningAPI.regenerate(applicationId);
      showSuccess('Report regenerated');
      fetchQueue();
    } catch (err) {
      showError('Failed to regenerate');
    }
  };

  const handleOverride = async (applicationId, data) => {
    try {
      await screeningAPI.override(applicationId, data);
      showSuccess('Report overridden');
      fetchQueue();
    } catch (err) {
      showError('Failed to override');
    }
  };

  const handleRegenerateReport = async (applicationId) => {
    setRegenerating(true);
    try {
      await screeningAPI.regenerate(applicationId);
      showSuccess('Report regenerated');
      fetchQueue();
    } catch (err) {
      showError('Failed to regenerate');
    } finally {
      setRegenerating(false);
    }
  };

  const formatDate = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
  };

  return (
    <div className="w-full pt-24 pb-12 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-container-high/60">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/20 text-secondary-container text-xs font-bold uppercase tracking-wider mb-1">
            <span className="material-symbols-outlined text-sm">psychology</span> AI Screening Review
          </div>
          <h1 className="font-headline-lg text-2xl sm:text-3xl text-primary font-bold mt-1">
            Screening Review Queue
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            Review and act on AI-generated screening reports
          </p>
        </div>
        <button
          onClick={fetchQueue}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary-container text-on-primary-container text-xs font-bold hover:bg-primary-container/80 transition-colors disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-sm">refresh</span> Refresh Queue
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
          <div className="flex items-center justify-between text-on-surface-variant mb-2">
            <span className="font-label-caps text-[11px] uppercase font-bold tracking-wider">Pending Review</span>
            <span className="material-symbols-outlined text-primary text-xl">pending</span>
          </div>
          <div className="font-headline-lg text-2xl font-bold text-primary">{stats.pending_review}</div>
          <span className="text-[11px] text-on-surface-variant mt-1 block">Awaiting review</span>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
          <div className="flex items-center justify-between text-on-surface-variant mb-2">
            <span className="font-label-caps text-[11px] uppercase font-bold tracking-wider">Approved</span>
            <span className="material-symbols-outlined text-green-600 text-xl">check_circle</span>
          </div>
          <div className="font-headline-lg text-2xl font-bold text-green-600">{stats.approved}</div>
          <span className="text-[11px] text-on-surface-variant mt-1 block">Candidates advanced</span>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
          <div className="flex items-center justify-between text-on-surface-variant mb-2">
            <span className="font-label-caps text-[11px] uppercase font-bold tracking-wider">Rejected</span>
            <span className="material-symbols-outlined text-rose-600 text-xl">cancel</span>
          </div>
          <div className="font-headline-lg text-2xl font-bold text-rose-600">{stats.rejected}</div>
          <span className="text-[11px] text-on-surface-variant mt-1 block">Candidates rejected</span>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
          <div className="flex items-center justify-between text-on-surface-variant mb-2">
            <span className="font-label-caps text-[11px] uppercase font-bold tracking-wider">Avg Score</span>
            <span className="material-symbols-outlined text-primary text-xl">insights</span>
          </div>
          <div className="font-headline-lg text-2xl font-bold text-primary">{stats.avg_score.toFixed(1)}%</div>
          <span className="text-[11px] text-on-surface-variant mt-1 block">Average screening score</span>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
          <div className="flex items-center justify-between text-on-surface-variant mb-2">
            <span className="font-label-caps text-[11px] uppercase font-bold tracking-wider">AI Cost</span>
            <span className="material-symbols-outlined text-amber-600 text-xl">attach_money</span>
          </div>
          <div className="font-headline-lg text-2xl font-bold text-amber-600">${stats.total_cost_usd?.toFixed(2) || '0.00'}</div>
          <span className="text-[11px] text-on-surface-variant mt-1 block">Total AI spend</span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-6 border border-surface-container-high/80 mb-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Filter by Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high bg-surface-container-lowest"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending Review</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <div className="flex gap-4">
            <div className="flex-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Min Score</label>
              <input
                type="number"
                min="0"
                max="100"
                value={filters.min_score}
                onChange={(e) => setFilters({ ...filters, min_score: parseInt(e.target.value) || 0 })}
                className="w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high bg-surface-container-lowest"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Max Score</label>
              <input
                type="number"
                min="0"
                max="100"
                value={filters.max_score}
                onChange={(e) => setFilters({ ...filters, max_score: parseInt(e.target.value) || 100 })}
                className="w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high bg-surface-container-lowest"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Review Queue */}
      <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <span className="material-symbols-outlined animate-spin text-primary text-3xl">refresh</span>
          </div>
        ) : queue.length === 0 ? (
          <div className="py-16 text-center">
            <span className="material-symbols-outlined text-4xl text-on-surface-variant/40 mb-3 block">inbox</span>
            <p className="text-on-surface-variant text-lg font-medium">No reports in review queue</p>
            <p className="text-on-surface-variant/60 text-sm mt-1">Screening reports awaiting review will appear here</p>
          </div>
        ) : (
          <div className="divide-y divide-surface-container-high">
            {queue.map((report) => (
              <ScreeningReportCard
                key={report.id}
                report={{
                  ...report,
                  can_regenerate: true,
                  can_override: true,
                }}
                onApprove={async (id) => {
                  try {
                    await screeningAPI.approve(id);
                    showSuccess('Report approved');
                    fetchQueue();
                  } catch (err) {
                    showError('Failed to approve');
                  }
                }}
                onReject={async (id) => {
                  const reason = prompt('Please provide a reason for rejection:');
                  if (!reason) return;
                  try {
                    await screeningAPI.reject(id, reason);
                    showSuccess('Candidate rejected');
                    fetchQueue();
                  } catch (err) {
                    showError('Failed to reject');
                  }
                }}
                onOverride={async (id, data) => {
                  try {
                    await screeningAPI.override(id, data);
                    showSuccess('Report overridden');
                    fetchQueue();
                  } catch (err) {
                    showError('Failed to override');
                  }
                }}
                onRegenerate={async (id) => {
                  try {
                    await screeningAPI.regenerate(id);
                    showSuccess('Report regenerated');
                    fetchQueue();
                  } catch (err) {
                    showError('Failed to regenerate');
                  }
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
