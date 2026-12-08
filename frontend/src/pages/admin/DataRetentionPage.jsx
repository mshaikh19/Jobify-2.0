import React, { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { adminAPI } from '../../services/api';

const STATUS_LABELS = {
  withdrawn: 'Withdrawn',
  deleted: 'Deleted',
};

export default function DataRetentionPage({ embedded = false }) {
  const { showError, showSuccess } = useToast();
  const [activeTab, setActiveTab] = useState('withdrawals');
  const [expiredRecords, setExpiredRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [purging, setPurging] = useState(false);
  const [stats, setStats] = useState({
    totalWithdrawn: 0,
    expiredCount: 0,
    totalDeleted: 0,
    screeningTotal: 0,
    screeningExpired: 0,
    screeningActive: 0,
  });

  useEffect(() => {
    fetchExpiredRecords();
    fetchScreeningStats();
  }, []);

  const fetchExpiredRecords = async () => {
    setLoading(true);
    try {
      const res = await adminAPI.getExpiredWithdrawals();
      const data = res.data || [];
      setExpiredRecords(data);
      setStats((prev) => ({
        ...prev,
        totalWithdrawn: data.length,
        expiredCount: data.filter(r => new Date(r.retention_until) <= new Date()).length,
      }));
    } catch (err) {
      showError('Failed to load expired withdrawal records');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchScreeningStats = async () => {
    try {
      const res = await adminAPI.getScreeningReportStats();
      const data = res.data || {};
      setStats((prev) => ({
        ...prev,
        screeningTotal: data.total_reports || 0,
        screeningExpired: data.expired_reports || 0,
        screeningActive: data.active_reports || 0,
      }));
    } catch (err) {
      console.error('Failed to fetch screening stats:', err);
    }
  };

  const handlePurgeExpired = async () => {
    if (!window.confirm('This will permanently delete ALL withdrawn applications past their retention period. This cannot be undone. Continue?')) {
      return;
    }
    setPurging(true);
    try {
      const res = await adminAPI.purgeExpiredWithdrawals();
      showSuccess(`Successfully purged ${res.deleted} expired withdrawal records`);
      fetchExpiredRecords();
    } catch (err) {
      showError('Failed to purge expired records');
      console.error(err);
    } finally {
      setPurging(false);
    }
  };

  const handlePurgeExpiredScreening = async () => {
    if (!window.confirm('This will permanently delete ALL screening reports past their retention period (2 years). This cannot be undone. Continue?')) {
      return;
    }
    setPurging(true);
    try {
      const res = await adminAPI.purgeExpiredScreeningReports();
      showSuccess(`Successfully purged ${res.deleted} expired screening reports`);
      fetchScreeningStats();
    } catch (err) {
      showError('Failed to purge expired screening reports');
      console.error(err);
    } finally {
      setPurging(false);
    }
  };

  const formatDate = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
  };

  const isExpired = (dateStr) => {
    if (!dateStr) return false;
    return new Date(dateStr) <= new Date();
  };

  return (
    <div className={`w-full bg-background max-w-7xl mx-auto space-y-6 ${embedded ? 'pt-2 pb-6' : 'pt-24 pb-12 min-h-screen px-4 sm:px-6 lg:px-8'}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-container-high/60">
        <div>
          <span className="font-label-caps text-xs uppercase text-secondary font-bold tracking-wider mb-1">
            <span className="material-symbols-outlined text-sm mr-1">schedule</span> Data Retention
          </span>
          <h1 className="font-headline-lg text-2xl sm:text-3xl text-primary font-bold mt-1">
            Data Retention Management
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            Manage retention policies and purge expired records
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchExpiredRecords}
            disabled={loading}
            className="px-4 py-2 rounded-full border border-surface-container-high text-xs font-bold text-primary hover:bg-surface-container transition-colors disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-sm mr-1">refresh</span> Refresh
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1 bg-surface-container-lowest rounded-xl p-1 border border-surface-container-high" role="tablist">
        <button
          role="tab"
          aria-selected={activeTab === 'withdrawals'}
          onClick={() => setActiveTab('withdrawals')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
            activeTab === 'withdrawals'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-sm mr-1">history</span>
          Withdrawals (1 Year)
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'screening'}
          onClick={() => setActiveTab('screening')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
            activeTab === 'screening'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-sm mr-1">psychology</span>
          Screening Reports (2 Years)
        </button>
      </div>

      {/* Stats Cards - Withdrawals */}
      {activeTab === 'withdrawals' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
            <div className="flex items-center justify-between text-on-surface-variant mb-2">
              <span className="font-label-caps text-[11px] uppercase font-bold tracking-wider">Total Withdrawn</span>
              <span className="material-symbols-outlined text-primary text-xl">history</span>
            </div>
            <div className="font-headline-lg text-2xl font-bold text-primary">{stats.totalWithdrawn}</div>
            <span className="text-[11px] text-on-surface-variant mt-1 block">Total withdrawal records</span>
          </div>

          <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
            <div className="flex items-center justify-between text-on-surface-variant mb-2">
              <span className="font-label-caps text-[11px] uppercase font-bold tracking-wider">Expired & Ready to Purge</span>
              <span className="material-symbols-outlined text-rose-600 text-xl">schedule</span>
            </div>
            <div className="font-headline-lg text-2xl font-bold text-rose-600">{stats.expiredCount}</div>
            <span className="text-[11px] text-rose-600 font-bold mt-1 block">Ready for permanent deletion</span>
          </div>

          <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
            <div className="flex items-center justify-between text-on-surface-variant mb-2">
              <span className="font-label-caps text-[11px] uppercase font-bold tracking-wider">Permanently Deleted</span>
              <span className="material-symbols-outlined text-rose-600 text-xl">delete_forever</span>
            </div>
            <div className="font-headline-lg text-2xl font-bold text-rose-600">{stats.totalDeleted}</div>
            <span className="text-[11px] text-on-surface-variant mt-1 block">All-time purge count</span>
          </div>
        </div>
      )}

      {/* Stats Cards - Screening Reports */}
      {activeTab === 'screening' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
            <div className="flex items-center justify-between text-on-surface-variant mb-2">
              <span className="font-label-caps text-[11px] uppercase font-bold tracking-wider">Total Reports</span>
              <span className="material-symbols-outlined text-primary text-xl">psychology</span>
            </div>
            <div className="font-headline-lg text-2xl font-bold text-primary">{stats.screeningTotal}</div>
            <span className="text-[11px] text-on-surface-variant mt-1 block">Total screening reports</span>
          </div>

          <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
            <div className="flex items-center justify-between text-on-surface-variant mb-2">
              <span className="font-label-caps text-[11px] uppercase font-bold tracking-wider">Expired & Ready to Purge</span>
              <span className="material-symbols-outlined text-rose-600 text-xl">schedule</span>
            </div>
            <div className="font-headline-lg text-2xl font-bold text-rose-600">{stats.screeningExpired}</div>
            <span className="text-[11px] text-rose-600 font-bold mt-1 block">Ready for permanent deletion</span>
          </div>

          <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
            <div className="flex items-center justify-between text-on-surface-variant mb-2">
              <span className="font-label-caps text-[11px] uppercase font-bold tracking-wider">Active Reports</span>
              <span className="material-symbols-outlined text-green-600 text-xl">check_circle</span>
            </div>
            <div className="font-headline-lg text-2xl font-bold text-green-600">{stats.screeningActive}</div>
            <span className="text-[11px] text-on-surface-variant mt-1 block">Within retention period</span>
          </div>
        </div>
      )}

      {/* Purge Buttons */}
      <div className="flex items-center gap-2">
        {activeTab === 'withdrawals' && stats.expiredCount > 0 && (
          <button
            onClick={handlePurgeExpired}
            disabled={purging}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-rose-600 text-on-rose font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed hover:bg-rose-700 transition-colors"
          >
            <span className="material-symbols-outlined text-sm">delete_forever</span>
            Purge All Expired Withdrawals
          </button>
        )}
        {activeTab === 'screening' && stats.screeningExpired > 0 && (
          <button
            onClick={handlePurgeExpiredScreening}
            disabled={purging}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-rose-600 text-on-rose font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed hover:bg-rose-700 transition-colors"
          >
            <span className="material-symbols-outlined text-sm">delete_forever</span>
            Purge All Expired Screening Reports
          </button>
        )}
      </div>

      {/* Expired Records Table */}
      <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high overflow-hidden">
        <div className="px-6 py-4 border-b border-surface-container-high flex items-center justify-between">
          <h2 className="font-headline-sm text-lg font-bold text-primary">
            {activeTab === 'withdrawals' ? 'Expired Withdrawal Records' : 'Expired Screening Reports'}
          </h2>
          <span className="text-xs text-on-surface-variant">{expiredRecords.length} records</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-xs font-bold uppercase tracking-wider text-on-surface-variant bg-surface-container-low">
                {activeTab === 'withdrawals' ? (
                  <>
                    <th className="px-4 py-3">Candidate</th>
                    <th className="px-4 py-3">Position</th>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Withdrawn</th>
                    <th className="px-4 py-3">Retention Until</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Reason</th>
                  </>
                ) : (
                  <>
                    <th className="px-4 py-3">Application ID</th>
                    <th className="px-4 py-3">Job ID</th>
                    <th className="px-4 py-3">Candidate ID</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-4 py-3">Retention Until</th>
                    <th className="px-4 py-3 text-right">Score</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-high">
              {(() => {
                if (loading) {
                  return (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-on-surface-variant">
                        <span className="material-symbols-outlined animate-spin text-primary">refresh</span> Loading...
                      </td>
                    </tr>
                  );
                }
                if (expiredRecords.length === 0) {
                  return (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-on-surface-variant">
                        No expired records found
                      </td>
                    </tr>
                  );
                }
                return expiredRecords.map((record) => (
                  <tr key={record.id} className="hover:bg-surface-container-low/50">
                    {activeTab === 'withdrawals' ? (
                      <>
                        <td className="px-4 py-3 text-sm text-primary font-medium">{record.seeker_name || 'Unknown'}</td>
                        <td className="px-4 py-3 text-sm text-on-surface-variant">{record.job_title || 'N/A'}</td>
                        <td className="px-4 py-3 text-sm text-on-surface-variant">{record.company_name || 'N/A'}</td>
                        <td className="px-4 py-3 text-sm text-on-surface-variant">{formatDate(record.withdrawn_at)}</td>
                        <td className="px-4 py-3 text-sm">
                          <span className={`font-medium ${isExpired(record.retention_until) ? 'text-rose-600' : 'text-on-surface-variant'}`}>
                            {formatDate(record.retention_until)}
                            {isExpired(record.retention_until) && ' (EXPIRED)'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${isExpired(record.retention_until) ? 'bg-rose-100 text-rose-700' : 'bg-green-100 text-green-700'}`}>
                            {isExpired(record.retention_until) ? 'EXPIRED' : 'ACTIVE'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-on-surface-variant text-right max-w-[200px] truncate">
                          {record.withdrawal_reason || '—'}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-3 text-sm font-mono text-primary">{record.application_id || 'N/A'}</td>
                        <td className="px-4 py-3 text-sm font-mono text-on-surface-variant">{record.job_id || 'N/A'}</td>
                        <td className="px-4 py-3 text-sm font-mono text-on-surface-variant">{record.candidate_id || 'N/A'}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-surface-container-high text-on-surface-variant`}>
                            {record.status || 'N/A'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-on-surface-variant">{formatDate(record.created_at)}</td>
                        <td className="px-4 py-3 text-sm">
                          <span className={`font-medium ${isExpired(record.retention_until) ? 'text-rose-600' : 'text-on-surface-variant'}`}>
                            {formatDate(record.retention_until)}
                            {isExpired(record.retention_until) && ' (EXPIRED)'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-on-surface-variant text-right">
                          {(record.overall_score ? (record.overall_score * 100).toFixed(0) + '%' : '—')}
                        </td>
                      </>
                    )}
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Policy Info */}
      <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-6 border border-surface-container-high">
        <h3 className="font-headline-sm text-lg font-bold text-primary mb-3 flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">info</span>
          Retention Policy
        </h3>
        <div className="space-y-3 text-sm text-on-surface-variant">
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-primary text-lg shrink-0 mt-0.5">check_circle</span>
            <div>
              <p className="font-medium text-primary">Withdrawal Retention: 365 days</p>
              <p className="text-xs text-on-surface-variant">Withdrawn applications are retained for 1 year from withdrawal date before eligible for permanent deletion.</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-primary text-lg shrink-0 mt-0.5">check_circle</span>
            <div>
              <p className="font-medium text-primary">Screening Report Retention: 730 days (2 years)</p>
              <p className="text-xs text-on-surface-variant">AI-generated screening reports are retained for 2 years from creation date.</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-primary text-lg shrink-0 mt-0.5">check_circle</span>
            <div>
              <p className="font-medium text-primary">Automatic Cleanup</p>
              <p className="text-xs text-on-surface-variant">Background job runs every 6 hours and daily at 2 AM UTC to purge expired records automatically.</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-rose-600 text-lg shrink-0 mt-0.5">warning</span>
            <div>
              <p className="font-medium text-rose-600">Permanent Deletion</p>
              <p className="text-xs text-on-surface-variant">Once purged, records are permanently deleted and cannot be recovered. Use the purge buttons with caution.</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-primary text-lg shrink-0 mt-0.5">check_circle</span>
            <div>
              <p className="font-medium text-primary">Manual Override</p>
              <p className="text-xs text-on-surface-variant">Admins can manually trigger purge at any time using the purge buttons above.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}