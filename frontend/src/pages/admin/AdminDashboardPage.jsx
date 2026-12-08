import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { adminAPI, jobsAPI, applicationsAPI } from '../../services/api';
import {
  Chart as ChartJS,
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  DoughnutController,
  BarController,
} from 'chart.js';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, DoughnutController, BarController);

import {
  PageHeader,
  Card,
  StatCard,
  StatusBadge,
  SkeletonRows,
  ActionButton,
  SectionHeading,
  EmptyState,
  Modal,
  initials,
  formatDate,
  formatRelative,
} from './adminUi';

// Chart Components
function DoughnutChart({ data, labels, colors, height = 280 }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new ChartJS(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors,
          borderWidth: 0,
          hoverOffset: 8,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            callbacks: {
              label: (context) => {
                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                const percentage = total > 0 ? ((context.raw / total) * 100).toFixed(1) : 0;
                return `${context.label}: ${context.raw} (${percentage}%)`;
              },
            },
          },
        },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
      }
    };
  }, [data, labels, colors]);

  return <canvas ref={canvasRef} height={height} />;
}

function BarChart({ data, labels, color = 'rgba(59, 130, 246, 0.8)', height = 280 }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new ChartJS(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Applications',
          data,
          backgroundColor: color,
          borderRadius: 6,
          borderSkipped: false,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => `${context.label}: ${context.raw}`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1, precision: 0 },
            grid: { color: 'rgba(0, 0, 0, 0.05)' },
          },
          x: {
            grid: { display: false },
          },
        },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
      }
    };
  }, [data, labels, color]);

  return <canvas ref={canvasRef} height={height} />;
}

function AdminDashboardContent() {
  const { showError, showSuccess } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  // Determine active section from URL
  const getActiveTab = () => {
    const path = location.pathname;
    if (path === '/admin' || path === '/admin/') return 'overview';
    if (path.startsWith('/admin/users')) return 'users';
    if (path.startsWith('/admin/employers')) return 'employers';
    if (path.startsWith('/admin/health')) return 'health';
    if (path.startsWith('/admin/audit')) return 'audit';
    if (path.startsWith('/admin/abuse')) return 'abuse';
    return 'overview';
  };

  const activeTab = getActiveTab();

  // State for all data
  const [systemStats, setSystemStats] = useState({
    users: { total: 0, job_seekers: 0, employers: 0, admins: 0 },
    jobs: { total: 0, active: 0, closed: 0, draft: 0, paused: 0 },
    applications: { total: 0, applied: 0, screening: 0, interview: 0, offer: 0, hired: 0, rejected: 0, withdrawn: 0 },
    screening: { total: 0, completed: 0, pending: 0, avgScore: 0 },
  });

  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersParams, setUsersParams] = useState({ role: '', skip: 0, limit: 20 });
  const [usersTotal, setUsersTotal] = useState(0);

  const [employers, setEmployers] = useState([]);
  const [employersLoading, setEmployersLoading] = useState(true);
  const [employersParams, setEmployersParams] = useState({ skip: 0, limit: 20 });
  const [employersTotal, setEmployersTotal] = useState(0);

  const [systemHealth, setSystemHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [failedDocsPage, setFailedDocsPage] = useState(1);
  const [notifFailPage, setNotifFailPage] = useState(1);
  const FAILED_DOCS_PER_PAGE = 5;

  const [auditEvents, setAuditEvents] = useState([]);
  const [auditLoading, setAuditLoading] = useState(true);

  const [abuseReports, setAbuseReports] = useState([]);
  const [abuseLoading, setAbuseLoading] = useState(true);

  const [jobsData, setJobsData] = useState([]);
  const [applicationsData, setApplicationsData] = useState([]);

  const [deleteModal, setDeleteModal] = useState({ open: false, user: null });

  // Fetch all system stats from multiple endpoints
  const fetchSystemStats = useCallback(async () => {
    try {
      const [statsRes, usersRes, jobsRes, appsStatsRes, screeningRes] = await Promise.all([
        adminAPI.getSystemStats(),
        adminAPI.getUsers({ limit: 1000 }), // Get more users for stats
        jobsAPI.list({ limit: 500 }), // Get all jobs for stats
        adminAPI.getApplicationStats(), // Get ALL application stats from admin endpoint
        adminAPI.getScreeningReportStats(),
      ]);

      const usersData = Array.isArray(usersRes.data?.items) ? usersRes.data.items : Array.isArray(usersRes.data) ? usersRes.data : [];
      const jobsData = Array.isArray(jobsRes.data?.items) ? jobsRes.data.items : Array.isArray(jobsRes.data) ? jobsRes.data : [];
      const appsStats = appsStatsRes.data || {};
      const screeningData = screeningRes.data || {};

      // Calculate user stats
      const userStats = {
        total: usersData.length,
        job_seekers: usersData.filter(u => u.role === 'job_seeker').length,
        employers: usersData.filter(u => u.role === 'employer').length,
        admins: usersData.filter(u => u.role === 'admin').length,
      };

      // Calculate job stats
      const jobStats = {
        total: jobsData.length,
        active: jobsData.filter(j => j.status === 'active' || j.status === 'published').length,
        closed: jobsData.filter(j => j.status === 'closed').length,
        draft: jobsData.filter(j => j.status === 'draft').length,
        paused: jobsData.filter(j => j.status === 'paused').length,
      };

      // Application stats from admin endpoint (all system applications)
      const appStats = {
        total: appsStats.total || 0,
        applied: appsStats.applied || 0,
        screening: appsStats.screening || 0,
        interview: appsStats.interview || 0,
        offer: appsStats.offer || 0,
        hired: appsStats.hired || 0,
        rejected: appsStats.rejected || 0,
        withdrawn: appsStats.withdrawn || 0,
      };

      // Calculate screening stats
      const screeningStats = {
        total: screeningData.total_reports || 0,
        completed: screeningData.active_reports || 0,
        pending: screeningData.expired_reports || 0,
        avgScore: screeningData.avg_score || 0,
      };

      setSystemStats({ users: userStats, jobs: jobStats, applications: appStats, screening: screeningStats });
      setUsers(usersData);
      setUsersTotal(usersRes.data?.total || usersData.length);
      setJobsData(jobsData);
      setApplicationsData([]);
    } catch (err) {
      console.error('Failed to fetch system stats:', err);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const res = await adminAPI.getUsers(usersParams);
      const data = res.data?.items || res.data || [];
      const total = res.data?.total || data.length;
      setUsers(data);
      setUsersTotal(total);
    } catch (err) {
      showError('Failed to load users');
      console.error(err);
    } finally {
      setUsersLoading(false);
    }
  }, [usersParams, showError]);

  const fetchEmployers = useCallback(async () => {
    setEmployersLoading(true);
    try {
      // Get employers and their job counts
      const [usersRes, jobsRes] = await Promise.all([
        adminAPI.getUsers({ role: 'employer', ...employersParams }),
        jobsAPI.list({ limit: 500 }), // Get all jobs for counting
      ]);
      
      const employerUsers = usersRes.data?.items || usersRes.data || [];
      const jobs = jobsRes.data?.items || jobsRes.data || [];
      
      // Calculate team size and job counts per employer
      const enriched = employerUsers.map(emp => {
        const employerJobs = jobs.filter(j => j.employer_id === emp.id);
        const activeJobs = employerJobs.filter(j => j.status === 'active' || j.status === 'published');
        return {
          ...emp,
          company_name: emp.company_name || emp.full_name || 'Unnamed Company',
          teamSize: 0, // Would need team members API
          jobsCount: employerJobs.length,
          activeJobsCount: activeJobs.length,
        };
      });
      
      setEmployers(enriched);
      setEmployersTotal(usersRes.data?.total || employerUsers.length);
    } catch (err) {
      showError('Failed to load employers');
      console.error(err);
    } finally {
      setEmployersLoading(false);
    }
  }, [employersParams, showError]);

  const fetchSystemHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const [sysRes, dbRes, modelRes, failedDocsRes, notifFailRes] = await Promise.all([
        adminAPI.getSystemHealth(),
        adminAPI.getDatabaseHealth(),
        adminAPI.getModelHealth(),
        adminAPI.getFailedDocuments(),
        adminAPI.getNotificationFailures(),
      ]);
      setSystemHealth({
        system: sysRes.data,
        database: dbRes.data,
        models: modelRes.data,
        failedDocuments: failedDocsRes.data,
        notificationFailures: notifFailRes.data,
      });
      setFailedDocsPage(1);
      setNotifFailPage(1);
    } catch (err) {
      console.error('Failed to fetch system health:', err);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  const fetchAuditEvents = useCallback(async () => {
    setAuditLoading(true);
    try {
      const res = await adminAPI.getAuditEvents({ page_size: 100 });
      setAuditEvents(res.data?.events || []);
    } catch (err) {
      showError('Failed to load audit events');
      console.error(err);
    } finally {
      setAuditLoading(false);
    }
  }, [showError]);

  const fetchAbuseReports = useCallback(async () => {
    setAbuseLoading(true);
    try {
      const res = await adminAPI.getAbuseReports({ page_size: 50 });
      setAbuseReports(res.data?.reports || []);
    } catch (err) {
      showError('Failed to load abuse reports');
      console.error(err);
    } finally {
      setAbuseLoading(false);
    }
  }, [showError]);

  // Initial load
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    fetchSystemStats();
    fetchSystemHealth();
    fetchAuditEvents();
    fetchAbuseReports();
  }, [fetchSystemStats, fetchSystemHealth, fetchAuditEvents, fetchAbuseReports]);

  // Tab-specific data fetching
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    if (activeTab === 'employers') fetchEmployers();
    if (activeTab === 'health') fetchSystemHealth();
    if (activeTab === 'audit') fetchAuditEvents();
    if (activeTab === 'abuse') fetchAbuseReports();
  }, [activeTab, fetchUsers, fetchEmployers, fetchSystemHealth, fetchAuditEvents, fetchAbuseReports]);

  const handleDeleteUser = (user) => {
    setDeleteModal({ open: true, user });
  };

  const handleToggleStatus = async (user) => {
    try {
      const res = await adminAPI.toggleUserStatus(user.id);
      showSuccess(`User ${user.email} ${res.data.is_active ? 'activated' : 'deactivated'}`);
      fetchUsers();
      fetchSystemStats();
    } catch (err) {
      showError('Failed to update user status');
      console.error(err);
    }
  };

  const confirmDeleteUser = async () => {
    if (!deleteModal.user) return;
    try {
      await adminAPI.deleteUser(deleteModal.user.id);
      showSuccess(`User ${deleteModal.user.email} deleted`);
      setDeleteModal({ open: false, user: null });
      fetchUsers();
      fetchSystemStats();
    } catch (err) {
      showError('Failed to delete user');
      console.error(err);
    }
  };

  const handleUserRoleFilter = (role) => {
    setUsersParams((prev) => ({ ...prev, role: role || '', skip: 0 }));
  };

  const getRoleColor = (role) => {
    const colors = {
      admin: 'admin',
      employer: 'employer',
      job_seeker: 'job_seeker',
    };
    return colors[role] || 'unknown';
  };

  const getApplicationStatusColor = (status) => {
    const colors = {
      applied: 'sky',
      screening: 'amber',
      interview: 'purple',
      offer: 'emerald',
      hired: 'emerald',
      rejected: 'rose',
      withdrawn: 'gray',
    };
    return colors[status] || 'unknown';
  };

  const formatNumber = (num) => {
    if (num === null || num === undefined || Number.isNaN(Number(num))) return '—';
    return new Intl.NumberFormat('en-US').format(Number(num));
  };

  // Render functions
  const renderOverviewTab = () => {
    const { users: u, jobs: j, applications: a, screening: s } = systemStats;
    
    return (
      <div className="space-y-6">
        <div className="mt-4">
          <PageHeader
            eyebrow="Platform Overview"
            title="Admin Dashboard"
            description="System-wide metrics, user management, and operational health monitoring."
            icon="dashboard"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Users"
            value={formatNumber(u.total)}
            hint={`${u.job_seekers} seekers · ${u.employers} employers · ${u.admins} admins`}
            icon="groups"
            tone="primary"
          />
          <StatCard
            label="Total Jobs"
            value={formatNumber(j.total)}
            hint={`${j.active} active · ${j.closed} closed · ${j.draft} draft`}
            icon="work"
            tone="accent"
          />
          <StatCard
            label="Applications"
            value={formatNumber(a.total)}
            hint={`${a.applied} applied · ${a.interview} interviewing · ${a.hired} hired`}
            icon="assignment"
            tone="sky"
          />
          <StatCard
            label="Screening Reports"
            value={formatNumber(s.total)}
            hint={`${s.completed} completed · ${Math.round(s.avgScore * 100)}% avg score`}
            icon="psychology"
            tone="amber"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <SectionHeading
              title="User Distribution"
              description="Breakdown by role"
              icon="pie_chart"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="h-64">
                <DoughnutChart
                  key={`doughnut-${u.job_seekers}-${u.employers}-${u.admins}`}
                  data={[u.job_seekers, u.employers, u.admins]}
                  labels={['Job Seekers', 'Employers', 'Admins']}
                  colors={['#3b82f6', '#8b5cf6', '#ef4444']}
                  height={280}
                />
              </div>
              <div className="flex flex-col gap-4">
                {[
                  { label: 'Job Seekers', count: u.job_seekers, color: '#3b82f6' },
                  { label: 'Employers', count: u.employers, color: '#8b5cf6' },
                  { label: 'Admins', count: u.admins, color: '#ef4444' },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="w-4 h-4 rounded-full" style={{ backgroundColor: item.color }}></div>
                    <div>
                      <p className="font-medium text-sm text-on-surface">{item.label}</p>
                      <p className="font-headline-lg text-2xl font-bold" style={{ color: item.color }}>{formatNumber(item.count)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card>
            <SectionHeading
              title="Application Pipeline"
              description="Applications by stage"
              icon="alt_route"
            />
            <div className="h-64">
              <BarChart
                key={`bar-${a.applied}-${a.screening}-${a.interview}-${a.offer}-${a.hired}-${a.rejected}`}
                data={[a.applied, a.screening, a.interview, a.offer, a.hired, a.rejected]}
                labels={['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected']}
                color="#3b82f6"
                height={280}
              />
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <SectionHeading
              title="Recent Audit Activity"
              description="Latest system-wide events"
              icon="history"
            />
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-xs font-bold uppercase tracking-wider text-on-surface-variant bg-surface-container-low">
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Resource</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container-high">
                  {auditLoading ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-on-surface-variant"><span className="material-symbols-outlined animate-spin text-primary">refresh</span> Loading...</td></tr>
                  ) : auditEvents.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-on-surface-variant">No audit events</td></tr>
                  ) : (
                    auditEvents.slice(0, 10).map((event) => (
                      <tr key={event.id} className="hover:bg-surface-container-low/50">
                        <td className="px-4 py-3 text-sm text-on-surface-variant">{formatRelative(event.timestamp)}</td>
                        <td className="px-4 py-3 text-sm font-medium text-primary">{event.actor_name || event.actor_id}</td>
                        <td className="px-4 py-3 text-sm text-on-surface-variant">{event.action}</td>
                        <td className="px-4 py-3 text-sm text-on-surface-variant/70">{event.resource_type}:{event.resource_id?.slice(0, 8)}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={event.success ? 'healthy' : 'critical'} label={event.success ? 'Success' : 'Failed'} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <SectionHeading
              title="Abuse Reports"
              description="Content moderation queue"
              icon="report"
            />
            <div className="space-y-3">
              {abuseLoading ? (
                <SkeletonRows rows={3} columns={3} />
              ) : abuseReports.length === 0 ? (
                <EmptyState icon="shield" title="No reports" description="All clear — no abuse reports pending" />
              ) : (
                abuseReports.slice(0, 5).map((report) => (
                  <div key={report.id} className="p-3 rounded-xl border border-surface-container-high bg-surface-container-low">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-rose-600">flag</span>
                        <div>
                          <p className="font-bold text-xs text-primary">{report.category}</p>
                          <p className="text-[10px] text-on-surface-variant">{report.reporter_name} • {formatRelative(report.created_at)}</p>
                        </div>
                      </div>
                      <StatusBadge status={report.status} label={report.status} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <SectionHeading title="Job Status Breakdown" icon="work" />
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100">
                <div className="flex items-center gap-2 mb-1">
                  <span className="material-symbols-outlined text-emerald-600 text-lg">check_circle</span>
                  <span className="text-sm font-medium text-emerald-800">Active</span>
                </div>
                <p className="font-bold text-2xl text-emerald-900">{formatNumber(j.active)}</p>
              </div>
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-100">
                <div className="flex items-center gap-2 mb-1">
                  <span className="material-symbols-outlined text-blue-600 text-lg">drafts</span>
                  <span className="text-sm font-medium text-blue-800">Draft</span>
                </div>
                <p className="font-bold text-2xl text-blue-900">{formatNumber(j.draft)}</p>
              </div>
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-100">
                <div className="flex items-center gap-2 mb-1">
                  <span className="material-symbols-outlined text-rose-600 text-lg">close</span>
                  <span className="text-sm font-medium text-rose-800">Closed</span>
                </div>
                <p className="font-bold text-2xl text-rose-900">{formatNumber(j.closed)}</p>
              </div>
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-100">
                <div className="flex items-center gap-2 mb-1">
                  <span className="material-symbols-outlined text-amber-600 text-lg">pause</span>
                  <span className="text-sm font-medium text-amber-800">Paused</span>
                </div>
                <p className="font-bold text-2xl text-amber-900">{formatNumber(j.paused)}</p>
              </div>
            </div>
          </Card>

          <Card>
            <SectionHeading title="Screening Stats" icon="psychology" />
            <div className="space-y-3">
              <div className="flex items-center justify-between p-2 rounded-lg bg-surface-container-low">
                <span className="text-sm text-on-surface-variant">Total Reports</span>
                <span className="font-bold text-primary">{formatNumber(s.total)}</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-surface-container-low">
                <span className="text-sm text-on-surface-variant">Active</span>
                <span className="font-bold text-emerald-600">{formatNumber(s.completed)}</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-surface-container-low">
                <span className="text-sm text-on-surface-variant">Expired</span>
                <span className="font-bold text-rose-600">{formatNumber(s.pending)}</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-surface-container-low">
                <span className="text-sm text-on-surface-variant">Avg Score</span>
                <span className="font-bold text-amber-600">{s.avgScore ? Math.round(s.avgScore * 100) + '%' : '—'}</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  };

  const renderUsersTab = () => (
    <div className="space-y-6">
      <div className="mt-4">
        <PageHeader
          eyebrow="User Management"
          title="All Users"
          description="Browse, filter, and manage platform users across all roles."
          icon="manage_accounts"
          actions={
            <div className="flex items-center gap-2">
              {[
                { value: '', label: 'All' },
                { value: 'admin', label: 'Admin' },
                { value: 'employer', label: 'Employer' },
                { value: 'job_seeker', label: 'Job Seeker' },
              ].map((role) => (
                <button
                  key={role.value}
                  onClick={() => handleUserRoleFilter(role.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    usersParams.role === role.value
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  {role.label}
                </button>
              ))}
            </div>
          }
        />
      </div>

      <Card padded={false}>
        {users.length > 0 && (
          <div className="px-4 py-3 border-b border-surface-container-high flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span>Showing {usersParams.skip + 1}–{Math.min(usersParams.skip + users.length, usersTotal)} of {usersTotal} users</span>
            <div className="flex items-center gap-2">
              <span className="text-on-surface-variant">
                Page {Math.floor(usersParams.skip / usersParams.limit) + 1} of {Math.ceil(usersTotal / usersParams.limit) || 1}
              </span>
              <ActionButton
                variant="ghost"
                icon="chevron_left"
                onClick={() => setUsersParams((p) => ({ ...p, skip: Math.max(0, p.skip - p.limit) }))}
                disabled={usersParams.skip === 0}
              >
                Previous
              </ActionButton>
              <ActionButton
                variant="ghost"
                icon="chevron_right"
                onClick={() => setUsersParams((p) => ({ ...p, skip: p.skip + p.limit }))}
                disabled={usersParams.skip + usersParams.limit >= usersTotal}
              >
                Next
              </ActionButton>
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-xs font-bold uppercase tracking-wider text-on-surface-variant bg-surface-container-low">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-high">
              {usersLoading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-on-surface-variant"><span className="material-symbols-outlined animate-spin text-primary">refresh</span> Loading...</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-on-surface-variant">No users found</td></tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="hover:bg-surface-container-low/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary-container text-secondary-container font-bold text-xs flex items-center justify-center">
                          {initials(user.full_name || user.email)}
                        </div>
                        <div>
                          <p className="font-medium text-sm text-primary">{user.full_name || 'Unnamed'}</p>
                          <p className="text-[10px] text-on-surface-variant">ID: {user.id?.slice(0, 8)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={getRoleColor(user.role)} label={user.role} />
                    </td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{user.email}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={user.is_active ? 'healthy' : 'dismissed'} label={user.is_active ? 'Active' : 'Inactive'} />
                    </td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{formatDate(user.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <ActionButton
                          variant="ghost"
                          size="sm"
                          icon={user.is_active ? 'block' : 'check_circle'}
                          onClick={() => handleToggleStatus(user)}
                          disabled={usersLoading}
                        >
                          {user.is_active ? 'Deactivate' : 'Activate'}
                        </ActionButton>
                        <button
                          onClick={() => handleDeleteUser(user)}
                          className="text-xs font-bold text-rose-600 hover:underline"
                          disabled={usersLoading}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {users.length > 0 && (
          <div className="px-4 py-3 border-t border-surface-container-high flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span>Showing {usersParams.skip + 1}–{Math.min(usersParams.skip + users.length, usersTotal)} of {usersTotal} users</span>
            <div className="flex items-center gap-2">
              <span className="text-on-surface-variant">
                Page {Math.floor(usersParams.skip / usersParams.limit) + 1} of {Math.ceil(usersTotal / usersParams.limit) || 1}
              </span>
              <ActionButton
                variant="ghost"
                icon="chevron_left"
                onClick={() => setUsersParams((p) => ({ ...p, skip: Math.max(0, p.skip - p.limit) }))}
                disabled={usersParams.skip === 0}
              >
                Previous
              </ActionButton>
              <ActionButton
                variant="ghost"
                icon="chevron_right"
                onClick={() => setUsersParams((p) => ({ ...p, skip: p.skip + p.limit }))}
                disabled={usersParams.skip + usersParams.limit >= usersTotal}
              >
                Next
              </ActionButton>
            </div>
          </div>
        )}
      </Card>
    </div>
  );

  const renderEmployersTab = () => (
    <div className="space-y-6">
      <div className="mt-4">
        <PageHeader
          eyebrow="Employer Management"
          title="Companies & Teams"
          description="View all employer accounts, their teams, and job postings."
          icon="business"
        />
      </div>

      <Card padded={false}>
        {employers.length > 0 && (
          <div className="px-4 py-3 border-b border-surface-container-high flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span>Showing {employersParams.skip + 1}–{Math.min(employersParams.skip + employers.length, employersTotal)} of {employersTotal} employers</span>
            <div className="flex items-center gap-2">
              <span className="text-on-surface-variant">
                Page {Math.floor(employersParams.skip / employersParams.limit) + 1} of {Math.ceil(employersTotal / employersParams.limit) || 1}
              </span>
              <ActionButton
                variant="ghost"
                icon="chevron_left"
                onClick={() => setEmployersParams((p) => ({ ...p, skip: Math.max(0, p.skip - p.limit) }))}
                disabled={employersParams.skip === 0}
              >
                Previous
              </ActionButton>
              <ActionButton
                variant="ghost"
                icon="chevron_right"
                onClick={() => setEmployersParams((p) => ({ ...p, skip: p.skip + p.limit }))}
                disabled={employersParams.skip + employersParams.limit >= employersTotal}
              >
                Next
              </ActionButton>
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-xs font-bold uppercase tracking-wider text-on-surface-variant bg-surface-container-low">
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Total Jobs</th>
                <th className="px-4 py-3">Active Jobs</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-high">
              {employersLoading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-on-surface-variant"><span className="material-symbols-outlined animate-spin text-primary">refresh</span> Loading...</td></tr>
              ) : employers.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-on-surface-variant">No employers found</td></tr>
              ) : (
                employers.map((emp) => (
                  <tr key={emp.id} className="hover:bg-surface-container-low/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-secondary-container/40 text-on-secondary-fixed font-bold text-xs flex items-center justify-center">
                          {initials(emp.company_name || emp.full_name)}
                        </div>
                        <div>
                          <p className="font-medium text-sm text-primary">{emp.company_name || emp.full_name || 'Unnamed Company'}</p>
                          <p className="text-[10px] text-on-surface-variant">ID: {emp.id?.slice(0, 8)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{emp.full_name || '—'}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{emp.jobsCount || 0}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{emp.activeJobsCount || 0}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{formatDate(emp.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDeleteUser(emp)}
                        className="text-xs font-bold text-rose-600 hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {employers.length > 0 && (
          <div className="px-4 py-3 border-t border-surface-container-high flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span>Showing {employersParams.skip + 1}–{Math.min(employersParams.skip + employers.length, employersTotal)} of {employersTotal} employers</span>
            <div className="flex items-center gap-2">
              <span className="text-on-surface-variant">
                Page {Math.floor(employersParams.skip / employersParams.limit) + 1} of {Math.ceil(employersTotal / employersParams.limit) || 1}
              </span>
              <ActionButton
                variant="ghost"
                icon="chevron_left"
                onClick={() => setEmployersParams((p) => ({ ...p, skip: Math.max(0, p.skip - p.limit) }))}
                disabled={employersParams.skip === 0}
              >
                Previous
              </ActionButton>
              <ActionButton
                variant="ghost"
                icon="chevron_right"
                onClick={() => setEmployersParams((p) => ({ ...p, skip: p.skip + p.limit }))}
                disabled={employersParams.skip + employersParams.limit >= employersTotal}
              >
                Next
              </ActionButton>
            </div>
          </div>
        )}
      </Card>
    </div>
  );

  const renderHealthTab = () => (
    <div className="space-y-6">
      <div className="mt-4">
        <PageHeader
          eyebrow="System Operations"
          title="Health & Monitoring"
          description="Real-time system health, database status, and AI model monitoring."
          icon="monitor_heart"
          actions={
            <ActionButton icon="refresh" onClick={fetchSystemHealth} disabled={healthLoading}>
              Refresh
            </ActionButton>
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* System Health */}
        <Card>
          <SectionHeading title="System Health" icon="computer" />
          {healthLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 bg-surface-container-low animate-pulse rounded" />
              ))}
            </div>
          ) : systemHealth?.system?.components?.length ? (
            <>
              {/* Overall Status */}
              <div className="mb-3 p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm text-on-surface">Overall Status</span>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={systemHealth.system.overall_status} label={systemHealth.system.overall_status} />
                    <span className="text-xs text-on-surface-variant">Checked {formatRelative(systemHealth.system.checked_at)}</span>
                  </div>
                </div>
              </div>

              {/* Components */}
              <div className="space-y-3">
                {systemHealth.system.components.map((check, idx) => (
                  <div key={idx} className="p-3 rounded-xl border border-surface-container-high bg-surface-container-low">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <StatusBadge status={check.status} label={check.name} />
                      </div>
                      <div className="flex items-center gap-2 text-right">
                        <span className="text-xs text-on-surface-variant">{check.message || 'OK'}</span>
                        <span className="text-xs text-on-surface-variant/60 whitespace-nowrap">
                          {formatRelative(check.last_check)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl mb-2 block">error</span>
              <p>Failed to load system health</p>
            </div>
          )}
        </Card>

        {/* AI Models Health */}
        <Card>
          <SectionHeading title="AI Models" icon="psychology" />
          {healthLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-20 bg-surface-container-low animate-pulse rounded" />
              ))}
            </div>
          ) : systemHealth?.models?.models?.length ? (
            <div className="space-y-3">
              {systemHealth.models.models.map((model, idx) => (
                <div key={idx} className="p-3 rounded-xl border border-surface-container-high bg-surface-container-low">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-on-surface">{model.model_name}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant">{model.provider}</span>
                    </div>
                    <StatusBadge status={model.status} label={model.status} />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs text-on-surface-variant">
                    <div>Latency: {model.avg_latency_ms}ms</div>
                    <div>Error rate: {(model.error_rate * 100).toFixed(1)}%</div>
                    <div>Quota: {model.quota_remaining}/{model.quota_limit}</div>
                  </div>
                  <div className="mt-2 text-xs text-on-surface-variant/70">
                    Last check: {formatRelative(model.last_successful_call)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl mb-2 block">psychology</span>
              <p>No model data</p>
            </div>
          )}
        </Card>
      </div>

      {/* Database Health - Full Width Row */}
      <div className="mt-6">
        <Card>
          <SectionHeading title="Database" icon="storage" />
          {healthLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-8 bg-surface-container-low animate-pulse rounded" />
              ))}
            </div>
          ) : systemHealth?.database ? (
            <>
              {/* Key Metrics */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high text-center">
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <StatusBadge status={systemHealth.database.connection_status} label="Connection" />
                  </div>
                  <p className="font-bold text-lg text-on-surface">{systemHealth.database.connection_status}</p>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high text-center">
                  <p className="font-bold text-lg text-on-surface">{systemHealth.database.collections?.length || 0}</p>
                  <p className="text-xs text-on-surface-variant">Collections</p>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high text-center">
                  <p className="font-bold text-lg text-on-surface">{(systemHealth.database.total_size_bytes / 1024 / 1024).toFixed(2)} MB</p>
                  <p className="text-xs text-on-surface-variant">Total Size</p>
                </div>
              </div>

              {/* Indexes Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-bold uppercase tracking-wider text-on-surface-variant bg-surface-container-low">
                      <th className="px-3 py-2">Collection</th>
                      <th className="px-3 py-2">Index</th>
                      <th className="px-3 py-2 hidden md:table-cell">Size</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container-high">
                    {systemHealth.database.collections?.slice(0, 10).map((idx, i) => (
                      <tr key={i} className="hover:bg-surface-container-low/50">
                        <td className="px-3 py-2 font-mono text-xs text-on-surface">{idx.collection}</td>
                        <td className="px-3 py-2 font-mono text-xs text-on-surface-variant">{idx.index_name}</td>
                        <td className="px-3 py-2 hidden md:table-cell text-xs text-on-surface-variant">{idx.size_bytes ? (idx.size_bytes / 1024).toFixed(1) + ' KB' : '—'}</td>
                        <td className="px-3 py-2">
                          <StatusBadge status={idx.status} label={idx.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {systemHealth.database.collections?.length > 10 && (
                <p className="mt-3 text-xs text-center text-on-surface-variant/60">
                  Showing 10 of {systemHealth.database.collections.length} indexes • Last checked: {formatRelative(systemHealth.database.checked_at)}
                </p>
              )}
            </>
          ) : (
            <div className="text-center py-8 text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl mb-2 block">error</span>
              <p>Failed to load</p>
            </div>
          )}
        </Card>
      </div>

      {/* Failed Documents - Full Width Row */}
      <div className="mt-6">
        <Card>
          <SectionHeading title="Failed Documents" icon="description" />
          {systemHealth?.failedDocuments?.failed_documents?.length > 0 ? (
            <>
              {/* Error Summary */}
              <div className="mb-4 p-3 rounded-lg bg-surface-container-low border border-surface-container-high">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-sm text-on-surface">Error Breakdown</span>
                  <span className="text-xs text-on-surface-variant">
                    {systemHealth.failedDocuments.total_failed} failed, {systemHealth.failedDocuments.total_retrying} retrying
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(
                    systemHealth.failedDocuments.failed_documents.reduce((acc, doc) => {
                      const key = doc.error.split(':')[0] || doc.error;
                      acc[key] = (acc[key] || 0) + 1;
                      return acc;
                    }, {})
                  ).map(([error, count]) => (
                    <span key={error} className="px-2 py-1 text-xs rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                      {error}: {count}
                    </span>
                  ))}
                </div>
              </div>

              {/* Documents Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-bold uppercase tracking-wider text-on-surface-variant bg-surface-container-low">
                      <th className="px-3 py-2 w-8"></th>
                      <th className="px-3 py-2">File</th>
                      <th className="px-3 py-2 hidden md:table-cell">Candidate</th>
                      <th className="px-3 py-2">Error</th>
                      <th className="px-3 py-2 hidden lg:table-cell">Retries</th>
                      <th className="px-3 py-2 hidden lg:table-cell">Last Attempt</th>
                      <th className="px-3 py-2 w-24"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container-high">
                    {(() => {
                      const docs = systemHealth.failedDocuments.failed_documents;
                      const start = (failedDocsPage - 1) * FAILED_DOCS_PER_PAGE;
                      const pageDocs = docs.slice(start, start + FAILED_DOCS_PER_PAGE);
                      return pageDocs.map((doc, idx) => (
                        <tr key={start + idx} className="hover:bg-surface-container-low/50">
                          <td className="px-3 py-2">
                            <StatusBadge status={doc.status === 'failed' ? 'critical' : 'warning'} label={doc.status} />
                          </td>
                          <td className="px-3 py-2 font-medium text-on-surface truncate max-w-xs">{doc.filename}</td>
                          <td className="px-3 py-2 hidden md:table-cell text-on-surface-variant font-mono text-xs">{doc.candidate_id}</td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <span className="text-on-surface-variant truncate block max-w-md" title={doc.error}>{doc.error}</span>
                              <button
                                onClick={() => navigator.clipboard.writeText(doc.error)}
                                className="p-1 text-on-surface-variant/60 hover:text-primary transition-colors"
                                title="Copy error"
                              >
                                <span className="material-symbols-outlined text-sm">content_copy</span>
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-2 hidden lg:table-cell text-center text-on-surface-variant">{doc.retry_count}</td>
                          <td className="px-3 py-2 hidden lg:table-cell text-on-surface-variant">{formatRelative(doc.last_attempt)}</td>
                          <td className="px-3 py-2">
                            <ActionButton
                              icon="restart_alt"
                              variant="ghost"
                              size="sm"
                              onClick={() => adminAPI.retryFailedDocuments([doc.document_id])}
                              className="text-rose-600 hover:bg-rose-50"
                            />
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>

              {systemHealth.failedDocuments.failed_documents.length > FAILED_DOCS_PER_PAGE && (
                <div className="mt-4 flex items-center justify-between">
                  <p className="text-xs text-on-surface-variant">
                    Showing {Math.min((failedDocsPage - 1) * FAILED_DOCS_PER_PAGE + 1, systemHealth.failedDocuments.failed_documents.length)}-{Math.min(failedDocsPage * FAILED_DOCS_PER_PAGE, systemHealth.failedDocuments.failed_documents.length)} of {systemHealth.failedDocuments.failed_documents.length}
                  </p>
                  <div className="flex items-center gap-2">
                    <ActionButton
                      icon="chevron_left"
                      variant="ghost"
                      size="sm"
                      onClick={() => setFailedDocsPage(p => Math.max(1, p - 1))}
                      disabled={failedDocsPage === 1}
                    />
                    <span className="text-sm font-medium text-on-surface px-2">
                      Page {failedDocsPage} / {Math.ceil(systemHealth.failedDocuments.failed_documents.length / FAILED_DOCS_PER_PAGE)}
                    </span>
                    <ActionButton
                      icon="chevron_right"
                      variant="ghost"
                      size="sm"
                      onClick={() => setFailedDocsPage(p => Math.min(p + 1, Math.ceil(systemHealth.failedDocuments.failed_documents.length / FAILED_DOCS_PER_PAGE)))}
                      disabled={failedDocsPage >= Math.ceil(systemHealth.failedDocuments.failed_documents.length / FAILED_DOCS_PER_PAGE)}
                    />
                  </div>
                </div>
              )}

              <div className="mt-4 pt-4 border-t border-surface-container-high flex justify-end">
                <ActionButton icon="restart_alt" variant="secondary" size="sm" onClick={() => adminAPI.retryFailedDocuments()}>
                  Retry All Failed
                </ActionButton>
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl mb-2 block">check_circle</span>
              <p>No failed documents</p>
            </div>
          )}
        </Card>

        {/* Notification Failures */}
        <Card>
          <SectionHeading title="Notification Failures" icon="notifications" />
          {systemHealth?.notificationFailures?.failures?.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-bold uppercase tracking-wider text-on-surface-variant bg-surface-container-low">
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Channel</th>
                      <th className="px-3 py-2 hidden md:table-cell">User</th>
                      <th className="px-3 py-2">Error</th>
                      <th className="px-3 py-2 hidden lg:table-cell">Retries</th>
                      <th className="px-3 py-2 hidden lg:table-cell">Last Attempt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container-high">
                    {(() => {
                      const fails = systemHealth.notificationFailures.failures;
                      const start = (notifFailPage - 1) * FAILED_DOCS_PER_PAGE;
                      const pageFails = fails.slice(start, start + FAILED_DOCS_PER_PAGE);
                      return pageFails.map((fail, idx) => (
                        <tr key={start + idx} className="hover:bg-surface-container-low/50">
                          <td className="px-3 py-2 font-medium text-on-surface">{fail.type}</td>
                          <td className="px-3 py-2">
                            <span className="text-xs px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant">{fail.channel}</span>
                          </td>
                          <td className="px-3 py-2 hidden md:table-cell text-on-surface-variant font-mono text-xs">{fail.user_id}</td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <span className="text-on-surface-variant truncate block max-w-md" title={fail.error}>{fail.error}</span>
                              <button
                                onClick={() => navigator.clipboard.writeText(fail.error)}
                                className="p-1 text-on-surface-variant/60 hover:text-primary transition-colors"
                                title="Copy error"
                              >
                                <span className="material-symbols-outlined text-sm">content_copy</span>
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-2 hidden lg:table-cell text-center text-on-surface-variant">{fail.retry_count}</td>
                          <td className="px-3 py-2 hidden lg:table-cell text-on-surface-variant">{formatRelative(fail.last_attempt)}</td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>

              {systemHealth.notificationFailures.failures.length > FAILED_DOCS_PER_PAGE && (
                <div className="mt-4 flex items-center justify-between">
                  <p className="text-xs text-on-surface-variant">
                    Showing {Math.min((notifFailPage - 1) * FAILED_DOCS_PER_PAGE + 1, systemHealth.notificationFailures.failures.length)}-{Math.min(notifFailPage * FAILED_DOCS_PER_PAGE, systemHealth.notificationFailures.failures.length)} of {systemHealth.notificationFailures.failures.length}
                  </p>
                  <div className="flex items-center gap-2">
                    <ActionButton
                      icon="chevron_left"
                      variant="ghost"
                      size="sm"
                      onClick={() => setNotifFailPage(p => Math.max(1, p - 1))}
                      disabled={notifFailPage === 1}
                    />
                    <span className="text-sm font-medium text-on-surface px-2">
                      Page {notifFailPage} / {Math.ceil(systemHealth.notificationFailures.failures.length / FAILED_DOCS_PER_PAGE)}
                    </span>
                    <ActionButton
                      icon="chevron_right"
                      variant="ghost"
                      size="sm"
                      onClick={() => setNotifFailPage(p => Math.min(p + 1, Math.ceil(systemHealth.notificationFailures.failures.length / FAILED_DOCS_PER_PAGE)))}
                      disabled={notifFailPage >= Math.ceil(systemHealth.notificationFailures.failures.length / FAILED_DOCS_PER_PAGE)}
                    />
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-8 text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl mb-2 block">notifications_active</span>
              <p>No notification failures</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );

  const renderAuditTab = () => (
    <div className="space-y-6">
      <div className="mt-4">
        <PageHeader
          eyebrow="Compliance"
          title="Audit Trail"
          description="Complete audit log of all system actions for compliance and debugging."
          icon="security"
          actions={
            <ActionButton icon="download" variant="secondary" onClick={() => adminAPI.exportAudit({}, 'csv')}>
              Export CSV
            </ActionButton>
          }
        />
      </div>

      <Card padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-xs font-bold uppercase tracking-wider text-on-surface-variant bg-surface-container-low">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Resource</th>
                <th className="px-4 py-3">Severity</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-high">
              {auditLoading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-on-surface-variant"><span className="material-symbols-outlined animate-spin text-primary">refresh</span> Loading...</td></tr>
              ) : auditEvents.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-on-surface-variant">No audit events</td></tr>
              ) : (
                auditEvents.map((event) => (
                  <tr key={event.id} className="hover:bg-surface-container-low/50">
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{formatDate(event.timestamp)}</td>
                    <td className="px-4 py-3 text-sm font-medium text-primary">{event.actor_name || 'System'}</td>
                    <td className="px-4 py-3"><StatusBadge status={event.actor_role} label={event.actor_role} /></td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{event.action}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{event.category}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant/70">{event.resource_type}:{event.resource_id?.slice(0, 12)}</td>
                    <td className="px-4 py-3"><StatusBadge status={event.severity} label={event.severity} /></td>
                    <td className="px-4 py-3"><StatusBadge status={event.success ? 'healthy' : 'critical'} label={event.success ? 'Success' : 'Failed'} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );

  const renderAbuseTab = () => (
    <div className="space-y-6">
      <div className="mt-4">
        <PageHeader
          eyebrow="Content Moderation"
          title="Abuse Reports"
          description="Review and manage user-submitted abuse reports."
          icon="report"
        />
      </div>

      <Card padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-xs font-bold uppercase tracking-wider text-on-surface-variant bg-surface-container-low">
                <th className="px-4 py-3">Report</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Reporter</th>
                <th className="px-4 py-3">Reported</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-high">
              {abuseLoading ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-on-surface-variant"><span className="material-symbols-outlined animate-spin text-primary">refresh</span> Loading...</td></tr>
              ) : abuseReports.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-on-surface-variant">
                  <EmptyState icon="shield" title="No reports" description="All clear — no abuse reports pending" />
                </td></tr>
              ) : (
                abuseReports.map((report) => (
                  <tr key={report.id} className="hover:bg-surface-container-low/50">
                    <td className="px-4 py-3 text-sm font-mono text-primary">{report.id?.slice(0, 12)}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{report.category}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{report.reporter_name}</td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{report.reported_user_name || '—'}</td>
                    <td className="px-4 py-3"><StatusBadge status={report.status} label={report.status} /></td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">{formatRelative(report.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <ActionButton variant="ghost" size="sm" onClick={() => {}}>
                        Review
                      </ActionButton>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );

  return (
    <div className="w-full">
      {activeTab === 'overview' && renderOverviewTab()}
      {activeTab === 'users' && renderUsersTab()}
      {activeTab === 'employers' && renderEmployersTab()}
      {activeTab === 'health' && renderHealthTab()}
      {activeTab === 'audit' && renderAuditTab()}
      {activeTab === 'abuse' && renderAbuseTab()}

      <Modal
        open={deleteModal.open}
        onClose={() => setDeleteModal({ open: false, user: null })}
        title="Delete User"
        description={`Are you sure you want to permanently delete ${deleteModal.user?.email || 'this user'}? This action cannot be undone.`}
        footer={
          <>
            <ActionButton variant="secondary" onClick={() => setDeleteModal({ open: false, user: null })}>
              Cancel
            </ActionButton>
            <ActionButton variant="danger" onClick={confirmDeleteUser}>
              Delete Permanently
            </ActionButton>
          </>
        }
      />
    </div>
  );
}

export default AdminDashboardContent;