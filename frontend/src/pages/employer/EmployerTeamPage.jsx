import React, { useState, useEffect, useCallback } from 'react';
import { useToast } from '../../context/ToastContext';
import { getUserAvatarUrl } from '../../utils/avatar';
import { teamsAPI } from '../../services/api';
import CustomSelect from '../../components/CustomSelect';

const ROLE_OPTIONS = [
  { value: 'owner', label: 'Owner', permissions: 'Full access, billing, delete org' },
  { value: 'admin', label: 'Admin', permissions: 'Manage team, jobs, candidates, settings' },
  { value: 'recruiter', label: 'Recruiter', permissions: 'Create jobs, view candidates, message' },
  { value: 'hiring_manager', label: 'Hiring Manager', permissions: 'Review candidates, approve jobs, interviews' },
  { value: 'viewer', label: 'Viewer', permissions: 'Read-only access to jobs and candidates' },
];

const RESPONSIBILITY_OPTIONS = [
  { value: 'manage_job_requisitions', label: 'Manage job requisitions' },
  { value: 'create_publish_job_postings', label: 'Create and publish job postings' },
  { value: 'view_applicants', label: 'View applicants' },
  { value: 'manage_applications', label: 'Manage applications' },
  { value: 'schedule_interviews', label: 'Schedule interviews' },
  { value: 'submit_candidate_feedback', label: 'Submit candidate feedback' },
  { value: 'manage_interview_rounds', label: 'Manage interview rounds' },
  { value: 'view_recruitment_analytics', label: 'View recruitment analytics' },
  { value: 'manage_team_members', label: 'Manage team members' },
  { value: 'edit_company_profile', label: 'Edit company profile' },
];

const ACCESS_RESTRICTION_OPTIONS = [
  { value: 'all_departments', label: 'All departments' },
  { value: 'selected_departments', label: 'Selected departments only' },
  { value: 'all_job_requisitions', label: 'All job requisitions' },
  { value: 'assigned_requisitions_only', label: 'Assigned requisitions only' },
  { value: 'candidate_contact_info', label: 'Candidate contact information' },
  { value: 'recruitment_reports', label: 'Recruitment reports' },
  { value: 'invite_team_members', label: 'Invite team members' },
];

const COUNTRY_CODES = [
  { code: '+1', label: '+1 (USA/Canada)' },
  { code: '+91', label: '+91 (India)' },
  { code: '+44', label: '+44 (UK)' },
  { code: '+61', label: '+61 (Australia)' },
  { code: '+49', label: '+49 (Germany)' },
  { code: '+33', label: '+33 (France)' },
  { code: '+81', label: '+81 (Japan)' },
  { code: '+86', label: '+86 (China)' },
  { code: '+55', label: '+55 (Brazil)' },
  { code: '+971', label: '+971 (UAE)' },
  { code: '+65', label: '+65 (Singapore)' },
  { code: '+852', label: '+852 (Hong Kong)' },
];

export default function EmployerTeamPage({ user, onNavigate }) {
  const { showError, showSuccess } = useToast();
  const [teamMembers, setTeamMembers] = useState([]);
  const [inviteModalOpen, setInviteModalOpen] = useState(() =>
    localStorage.getItem('employer_team_invite_modal') === 'true'
  );
  const [inviteStep, setInviteStep] = useState(1);
  const [editMember, setEditMember] = useState(null);
  const [inviteForm, setInviteForm] = useState(() => {
    try {
      const saved = localStorage.getItem('employer_team_invite_form');
      if (saved) return JSON.parse(saved);
    } catch {}
    return getDefaultForm();
  });
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [errors, setErrors] = useState({});

  const fetchMembers = async () => {
    if (!user) return;
    try {
      setFetching(true);
      const res = await teamsAPI.getMembers();
      const members = (res.data || []).filter(
        m => m.user_id !== user.id && m.id !== user.id
      );
      setTeamMembers(members);
    } catch (err) {
      const detail = err.response?.data?.detail || err.message || String(err);
      console.error('fetchMembers error:', detail);
      showError(`Failed to load team members: ${detail}`);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchMembers();
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem('employer_team_invite_modal', inviteModalOpen.toString());
  }, [inviteModalOpen]);

  useEffect(() => {
    localStorage.setItem('employer_team_invite_form', JSON.stringify(inviteForm));
  }, [inviteForm]);

  const closeInviteModal = () => {
    setInviteModalOpen(false);
    setInviteStep(1);
    setErrors({});
  };

  function getDefaultForm() {
    return {
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      country_code: '+1',
      avatar_url: '',
      job_designation: 'Talent Acquisition Specialist',
      department: 'Human Resources',
      employee_id: '',
      reporting_manager: '',
      company_role: 'recruiter',
      responsibilities: [],
      access_restrictions: [],
      invitation_expiry_days: 7,
      send_invitation_email: true,
      welcome_message: '',
      role: 'recruiter',
      message: '',
    };
  }

  const validateStep1 = () => {
    const newErrors = {};
    if (!inviteForm.first_name.trim()) newErrors.first_name = 'First name is required';
    if (!inviteForm.last_name.trim()) newErrors.last_name = 'Last name is required';
    if (!inviteForm.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteForm.email)) newErrors.email = 'Invalid email format';
    if (!inviteForm.job_designation.trim()) newErrors.job_designation = 'Job designation is required';
    if (!inviteForm.department.trim()) newErrors.department = 'Department is required';
    if (!inviteForm.company_role) newErrors.company_role = 'Company role is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNextStep = () => {
    if (validateStep1()) {
      setInviteStep(2);
      setErrors({});
    }
  };

  const handlePrevStep = () => {
    setInviteStep(1);
    setErrors({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const fullName = `${inviteForm.first_name.trim()} ${inviteForm.last_name.trim()}`.trim();
      const res = await teamsAPI.inviteMember({
        email: inviteForm.email,
        full_name: fullName,
        phone: inviteForm.phone,
        country_code: inviteForm.country_code,
        job_designation: inviteForm.job_designation,
        department: inviteForm.department,
        employee_id: inviteForm.employee_id,
        reporting_manager: inviteForm.reporting_manager,
        company_role: inviteForm.company_role,
        responsibilities: inviteForm.responsibilities,
        access_restrictions: inviteForm.access_restrictions,
        invitation_expiry_days: inviteForm.invitation_expiry_days,
        send_invitation_email: inviteForm.send_invitation_email,
        welcome_message: inviteForm.message || inviteForm.welcome_message,
        role: inviteForm.company_role,
        message: inviteForm.message,
      });
      setTeamMembers(prev => [...prev, res.data]);
      setInviteModalOpen(false);
      setInviteStep(1);
      setInviteForm({
        first_name: '', last_name: '', email: '', phone: '', country_code: '+1', avatar_url: '',
        job_designation: '', department: '', employee_id: '', reporting_manager: '',
        company_role: 'recruiter', responsibilities: [], access_restrictions: [],
        invitation_expiry_days: 7, send_invitation_email: true, welcome_message: '',
        role: 'recruiter', message: '',
      });
      localStorage.removeItem('employer_team_invite_form');
      setErrors({});
      const emailStatus = res.data.email_status;
      if (emailStatus === 'skipped') {
        showSuccess(`Invitation saved for ${inviteForm.email}. Email not sent (SMTP not configured).`);
      } else if (emailStatus === 'failed') {
        showSuccess(`Invitation saved for ${inviteForm.email}. Email delivery failed.`);
      } else {
        showSuccess(`Invitation sent to ${inviteForm.email}`);
      }
    } catch (err) {
      setErrors({ submit: err.response?.data?.detail || 'Failed to send invitation' });
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async (memberId, newRole) => {
    try {
      const res = await teamsAPI.updateMember(memberId, { role: newRole });
      setTeamMembers(prev => prev.map(m => m.id === memberId ? res.data : m));
      showSuccess('Role updated successfully');
    } catch (err) {
      showError(err.response?.data?.detail || 'Failed to update role');
    }
  };

  const openEditMember = (member) => {
    setEditMember({ id: member.id, role: member.role, status: member.status });
  };

  const closeEditMember = () => {
    setEditMember(null);
  };

  const handleSaveEditMember = async () => {
    if (!editMember) return;
    setLoading(true);
    try {
      const res = await teamsAPI.updateMember(editMember.id, {
        role: editMember.role,
        status: editMember.status,
      });
      setTeamMembers(prev => prev.map(m => m.id === editMember.id ? res.data : m));
      showSuccess('Member permissions updated');
      closeEditMember();
    } catch (err) {
      showError(err.response?.data?.detail || 'Failed to update member');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveMember = async (memberId) => {
    if (!window.confirm('Remove this team member? This action cannot be undone.')) return;
    try {
      await teamsAPI.removeMember(memberId);
      setTeamMembers(prev => prev.filter(m => m.id !== memberId));
      showSuccess('Team member removed');
    } catch (err) {
      showError(err.response?.data?.detail || 'Failed to remove member');
    }
  };

  const handleResendInvite = async (memberId) => {
    try {
      const res = await teamsAPI.resendInvite(memberId);
      setTeamMembers(prev => prev.map(m => m.id === memberId ? res.data : m));
      const emailStatus = res.data.email_status;
      if (emailStatus === 'skipped') {
        showSuccess('Invitation resent. Email not sent (SMTP not configured).');
      } else if (emailStatus === 'failed') {
        showSuccess('Invitation resent. Email delivery failed.');
      } else {
        showSuccess('Invitation resent');
      }
    } catch (err) {
      showError(err.response?.data?.detail || 'Failed to resend invitation');
    }
  };

  const activeMembers = teamMembers.filter(m => m.status === 'active');
  const pendingMembers = teamMembers.filter(m => m.status === 'pending');

  const handleInputChange = (field, value) => {
    setInviteForm(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const renderMemberRow = (member, isPending = false) => (
    <tr key={member.id} className={`hover:bg-surface-container-lowest/60 transition-colors ${isPending ? 'opacity-70' : ''}`}>
      <td className="py-4 px-6">
        <div className="flex items-center gap-3">
          {member.avatar_url ? (
            <img
              src={getUserAvatarUrl({ ...member, role: member.role })}
              alt={member.full_name}
              crossOrigin="anonymous"
              onError={(e) => { e.currentTarget.src = getUserAvatarUrl({ ...member, role: member.role, avatar_url: null }); }}
              className="w-10 h-10 rounded-xl object-contain ring-2 ring-primary/10 shrink-0 bg-surface-container-low"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-surface-container-low flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-on-surface-variant">{isPending ? 'person_outline' : 'person'}</span>
            </div>
          )}
          <div>
            <div className="font-bold text-sm text-primary">{member.full_name}</div>
            <div className="text-xs text-on-surface-variant">{member.email}</div>
          </div>
        </div>
      </td>
      <td className="py-4 px-6">
        {isPending ? (
          <span className="px-2 py-1 rounded-lg bg-surface-container-low text-xs text-on-surface border border-surface-container-high">
            {ROLE_OPTIONS.find(opt => opt.value === member.role)?.label || member.role}
          </span>
        ) : (
          <select
            value={member.role}
            onChange={(e) => handleRoleChange(member.id, e.target.value)}
            className="px-2 py-1 rounded-lg bg-surface-container-low text-xs text-on-surface border border-surface-container-high focus:outline-none focus:border-primary min-w-[140px]"
          >
            {ROLE_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        )}
      </td>
      <td className="py-4 px-6">
        {isPending ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 ring-1 ring-amber-300">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
            Pending
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            Active
          </span>
        )}
      </td>
      <td className="py-4 px-6 text-xs text-on-surface-variant">
        {isPending
          ? (member.invited_at ? new Date(member.invited_at).toLocaleDateString() : '\u2014')
          : (member.joined_at ? new Date(member.joined_at).toLocaleDateString() : '\u2014')
        }
      </td>
      <td className="py-4 px-6 text-right">
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => handleResendInvite(member.id)}
            className="px-3 py-1.5 rounded-full text-xs font-bold bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed shadow-xs"
          >
            Resend Invite
          </button>
          {!isPending && (
            <button
              type="button"
              onClick={() => openEditMember(member)}
              className="p-1.5 rounded-lg hover:bg-surface-container text-primary"
              title="Edit permissions"
            >
              <span className="material-symbols-outlined text-lg">tune</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handleRemoveMember(member.id)}
            className="p-1.5 rounded-lg hover:bg-surface-container text-rose-600"
            title={isPending ? 'Cancel invitation' : 'Remove member'}
          >
            <span className="material-symbols-outlined text-lg">{isPending ? 'cancel' : 'person_remove'}</span>
          </button>
        </div>
      </td>
    </tr>
  );

  const renderTableRows = () => {
    if (activeMembers.length === 0 && pendingMembers.length === 0) {
      return (
        <tr>
          <td colSpan="6" className="py-12 text-center text-on-surface-variant">
            No team members yet. Invite your first colleague to get started.
          </td>
        </tr>
      );
    }
    return (
      <>
        {activeMembers.map(member => renderMemberRow(member, false))}
        {pendingMembers.map(member => renderMemberRow(member, true))}
      </>
    );
  };

  const Step1Content = useCallback(
    ({ inviteForm, handleInputChange, errors, teamMembers }) => (
    <div>
      <h3 className="font-headline-sm text-base font-bold text-primary mb-4">Step 1 of 2 – Member Details</h3>
      
      {/* Personal Information */}
      <div className="space-y-4">
        <h4 className="font-bold text-sm text-on-surface flex items-center gap-2">
          <span className="material-symbols-outlined text-primary text-lg">person</span>
          1. Personal Information
        </h4>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">First Name *</label>
            <input
              type="text"
              value={inviteForm.first_name}
              onChange={(e) => handleInputChange('first_name', e.target.value)}
              className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${
                errors.first_name ? 'border-rose-500' : 'border-surface-container-high'
              }`}
              placeholder="John"
              required
            />
            {errors.first_name && <p className="text-xs text-rose-500 mt-1">{errors.first_name}</p>}
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Last Name *</label>
            <input
              type="text"
              value={inviteForm.last_name}
              onChange={(e) => handleInputChange('last_name', e.target.value)}
              className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${
                errors.last_name ? 'border-rose-500' : 'border-surface-container-high'
              }`}
              placeholder="Doe"
              required
            />
            {errors.last_name && <p className="text-xs text-rose-500 mt-1">{errors.last_name}</p>}
          </div>
        </div>
        
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Work Email Address *</label>
          <input
            type="email"
            value={inviteForm.email}
            onChange={(e) => handleInputChange('email', e.target.value)}
            className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${
              errors.email ? 'border-rose-500' : 'border-surface-container-high'
            }`}
            placeholder="john@company.com"
            required
          />
          {errors.email && <p className="text-xs text-rose-500 mt-1">{errors.email}</p>}
        </div>
        
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Contact Number</label>
            <div className="flex gap-2">
              <select
                value={inviteForm.country_code}
                onChange={(e) => handleInputChange('country_code', e.target.value)}
                className="w-48 px-3 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high bg-surface-container-low"
              >
                {COUNTRY_CODES.map(c => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </select>
              <input
                type="tel"
                value={inviteForm.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                className="flex-1 px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high"
                placeholder="(555) 123-4567"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Profile Photo URL (optional)</label>
            <input
              type="url"
              value={inviteForm.avatar_url}
              onChange={(e) => handleInputChange('avatar_url', e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high"
              placeholder="https://example.com/photo.jpg"
            />
          </div>
        </div>
        
        {/* Professional Information */}
        <div className="space-y-4 pt-4 border-t border-surface-container-high">
          <h4 className="font-bold text-sm text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">work</span>
            2. Professional Information
          </h4>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Job Designation *</label>
              <input
                type="text"
                value={inviteForm.job_designation}
                onChange={(e) => handleInputChange('job_designation', e.target.value)}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${
                  errors.job_designation ? 'border-rose-500' : 'border-surface-container-high'
                }`}
                placeholder=""
                required
              />
              {errors.job_designation && <p className="text-xs text-rose-500 mt-1">{errors.job_designation}</p>}
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Department *</label>
              <input
                type="text"
                value={inviteForm.department}
                onChange={(e) => handleInputChange('department', e.target.value)}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${
                  errors.department ? 'border-rose-500' : 'border-surface-container-high'
                }`}
                placeholder=""
                required
              />
              {errors.department && <p className="text-xs text-rose-500 mt-1">{errors.department}</p>}
            </div>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Employee ID (optional)</label>
              <input
                type="text"
                value={inviteForm.employee_id}
                onChange={(e) => handleInputChange('employee_id', e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high"
                placeholder="EMP-00123"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Reporting Manager (optional)</label>
              <select
                value={inviteForm.reporting_manager}
                onChange={(e) => handleInputChange('reporting_manager', e.target.value)}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${
                  errors.reporting_manager ? 'border-rose-500' : 'border-surface-container-high'
                }`}
              >
                <option value="">Select a manager</option>
                {teamMembers
                  .filter(m => ['owner', 'admin', 'hiring_manager'].includes(m.role))
                  .map(member => (
                    <option key={member.id} value={member.full_name}>
                      {member.full_name} ({member.email || 'no email'}) [{member.role}]
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </div>

        <div className="bg-surface-container-low p-3 rounded-xl border border-surface-container-high text-[11px] text-on-surface-variant mb-6">
          <span className="material-symbols-outlined text-secondary text-base align-middle me-1">info</span>
          The work email will be used to send the invitation and activate the team member's account.
        </div>
      </div>
    </div>
    ),
    []
  );

  const Step2Content = useCallback(
    ({ inviteForm, handleInputChange, errors }) => (
    <div className="space-y-5">
      <h3 className="font-headline-sm text-base font-bold text-primary mb-4">Step 2 of 2 – Role & Permissions</h3>
      <div className="space-y-5">
        {/* 3. Assign Company Role */}
        <div className="bg-surface-container-low p-4 rounded-xl border border-surface-container-high">
          <h4 className="font-bold text-sm text-on-surface mb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">admin_panel_settings</span>
            3. Assign Company Role
          </h4>
          <CustomSelect
            value={inviteForm.company_role}
            onChange={(v) => handleInputChange('company_role', v)}
            options={[
              { value: 'company_administrator', label: 'Company Administrator' },
              { value: 'recruiter', label: 'Recruiter' },
              { value: 'hiring_manager', label: 'Hiring Manager' },
              { value: 'interviewer', label: 'Interviewer' },
              { value: 'hr_manager', label: 'HR Manager' },
              { value: 'custom_role', label: 'Custom Role (optional advanced feature)' },
            ]}
            placeholder="Select company role"
            bordered
            error={!!errors.company_role}
          />
        </div>

        {/* 4. Assign Responsibilities */}
        <div className="bg-surface-container-low p-4 rounded-xl border border-surface-container-high">
          <h4 className="font-bold text-sm text-on-surface mb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">checklist</span>
            4. Assign Responsibilities
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {RESPONSIBILITY_OPTIONS.map((opt) => (
              <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inviteForm.responsibilities?.includes(opt.value)}
                  onChange={(e) => {
                    const current = inviteForm.responsibilities || [];
                    if (e.target.checked) {
                      handleInputChange('responsibilities', [...current, opt.value]);
                    } else {
                      handleInputChange('responsibilities', current.filter(v => v !== opt.value));
                    }
                  }}
                  className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary"
                />
                <span className="text-sm text-on-surface">{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* 5. Access Restrictions */}
        <div className="bg-surface-container-low p-4 rounded-xl border border-surface-container-high">
          <h4 className="font-bold text-sm text-on-surface mb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">shield</span>
            5. Access Restrictions
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ACCESS_RESTRICTION_OPTIONS.map((opt) => (
              <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inviteForm.access_restrictions?.includes(opt.value)}
                  onChange={(e) => {
                    const current = inviteForm.access_restrictions || [];
                    if (e.target.checked) {
                      handleInputChange('access_restrictions', [...current, opt.value]);
                    } else {
                      handleInputChange('access_restrictions', current.filter(v => v !== opt.value));
                    }
                  }}
                  className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary"
                />
                <span className="text-sm text-on-surface">{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* 6. Invitation Settings */}
        <div className="bg-surface-container-low p-4 rounded-xl border border-surface-container-high mb-6">
          <h4 className="font-bold text-sm text-on-surface mb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">mail</span>
            6. Invitation Settings
          </h4>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Invitation Expiry (days) *</label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={inviteForm.invitation_expiry_days}
                  onChange={(e) => handleInputChange('invitation_expiry_days', parseInt(e.target.value) || 7)}
                  className="w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high"
                  required
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="send_invitation_email"
                  checked={inviteForm.send_invitation_email}
                  onChange={(e) => handleInputChange('send_invitation_email', e.target.checked)}
                  className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary"
                />
                <label htmlFor="send_invitation_email" className="text-sm text-on-surface cursor-pointer">
                  Send invitation email (enabled by default)
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Optional Welcome Message</label>
              <textarea
                rows={3}
                value={inviteForm.welcome_message}
                onChange={(e) => handleInputChange('welcome_message', e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high resize-none"
                placeholder="Add a short welcome note to the invitation..."
              />
            </div>
          </div>
        </div>

        {errors.submit && <p className="text-xs text-rose-500">{errors.submit}</p>}
      </div>
    </div>
    ),
    []
  );

  return (
    <div className="w-full pt-24 pb-16 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-container-high/60">
        <div>
          <span className="font-label-caps text-xs uppercase text-secondary font-bold tracking-widest">
            Team Management
          </span>
          <h1 className="font-headline-lg text-2xl sm:text-3xl text-primary font-bold mt-1">
            Hiring Team
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            Manage team members, roles, and permissions for your hiring organization.
          </p>
        </div>

        <button
          type="button"
          onClick={() => { setInviteStep(1); setInviteModalOpen(true); }}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold shadow-[0_4px_16px_rgba(204,242,26,0.35)] hover:bg-primary/90 transition-all"
        >
          <span className="material-symbols-outlined text-base">person_add</span>
          <span>Invite Member</span>
        </button>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
          <div className="font-headline-lg text-3xl font-bold text-primary">{teamMembers.length}</div>
          <div className="text-[11px] text-on-surface-variant mt-1">Total Members</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
          <div className="font-headline-lg text-3xl font-bold text-emerald-600">{activeMembers.length}</div>
          <div className="text-[11px] text-on-surface-variant mt-1">Active</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
          <div className="font-headline-lg text-3xl font-bold text-amber-600">{pendingMembers.length}</div>
          <div className="text-[11px] text-on-surface-variant mt-1">Pending Invites</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
          <div className="font-headline-lg text-3xl font-bold text-secondary-container">{new Set(activeMembers.map(m => m.role)).size}</div>
          <div className="text-[11px] text-on-surface-variant mt-1">Roles Used</div>
        </div>
      </div>

      {/* Team Members Table */}
      <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high/80 shadow-xs overflow-hidden">
        {fetching ? (
          <div className="p-12 text-center">
            <span className="material-symbols-outlined text-3xl text-secondary-container animate-spin">cloud_sync</span>
            <p className="text-xs text-on-surface-variant mt-2">Loading team members...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-container-low text-on-surface-variant font-bold uppercase tracking-wider text-[10px] border-b border-surface-container-high">
                <tr>
                  <th className="py-3.5 px-6">Member</th>
                  <th className="py-3.5 px-6">Role</th>
                  <th className="py-3.5 px-6">Status</th>
                  <th className="py-3.5 px-6">Joined</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {renderTableRows()}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Role Permissions Reference */}
      <div className="bg-surface-container-lowest rounded-2xl p-6 border border-surface-container-high/80 shadow-xs">
        <h3 className="font-headline-sm text-lg font-bold text-primary mb-4">Role Permissions</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {ROLE_OPTIONS.map(role => (
            <div key={role.value} className="p-4 rounded-xl bg-surface-container-low border border-surface-container-high">
              <div className="font-bold text-sm text-primary mb-2">{role.label}</div>
              <p className="text-xs text-on-surface-variant">{role.permissions}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Invite Modal - 2 Step Form */}
      {inviteModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-primary/70 animate-fadeIn" onClick={closeInviteModal}>
          <div className="fixed inset-0 bg-primary/70" />
          <div className="relative z-61 bg-surface-container-lowest w-full max-w-2xl rounded-2xl border border-surface-container-high shadow-xl overflow-hidden flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            {/* Progress Indicator - Fixed at top */}
            <div className="bg-primary-container px-5 py-4 border-b border-surface-container-high flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`flex items-center gap-2 ${inviteStep === 1 ? 'text-on-primary' : 'text-on-primary/60'}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${inviteStep === 1 ? 'bg-on-primary text-primary' : 'bg-on-primary/20'}`}>
                      1
                    </div>
                    <span className="font-medium text-sm">Member Details</span>
                  </div>
                  <div className="w-16 h-0.5 bg-on-primary/20" />
                  <div className={`flex items-center gap-2 ${inviteStep === 2 ? 'text-on-primary' : 'text-on-primary/60'}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${inviteStep === 2 ? 'bg-on-primary text-primary' : 'bg-on-primary/20'}`}>
                      2
                    </div>
                    <span className="font-medium text-sm">Role & Permissions</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Form Content - Scrollable */}
            <div className="flex-1 overflow-y-auto p-6 min-h-0">
              <form onSubmit={handleSubmit}>
                <div className="space-y-5">
                  <div>
                    {inviteStep === 1 && (
                      <Step1Content
                        inviteForm={inviteForm}
                        handleInputChange={handleInputChange}
                        errors={errors}
                        teamMembers={teamMembers}
                      />
                    )}
                    {inviteStep === 2 && (
                      <Step2Content
                        inviteForm={inviteForm}
                        handleInputChange={handleInputChange}
                        errors={errors}
                      />
                    )}
                   </div>
                  </div>
                {/* Fixed Footer - Buttons */}
            <div className="flex justify-between pt-4 border-t border-surface-container-high flex-shrink-0 px-6 pb-6">
              {inviteStep === 1 && (
                <button
                  type="button"
                  onClick={closeInviteModal}
                  className="px-4 py-2 rounded-full border border-surface-container-high text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors"
                >
                  Cancel
                </button>
              )}
              {inviteStep === 2 && (
                <button
                  type="button"
                  onClick={handlePrevStep}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full border border-surface-container-high text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors"
                >
                  <span className="material-symbols-outlined text-sm">arrow_back</span>
                  Back
                </button>
              )}
              <div className="flex gap-2 ml-auto">
                {inviteStep === 1 && (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold transition-all"
                  >
                    Next <span className="material-symbols-outlined text-sm">arrow_forward</span>
                  </button>
                )}
                {inviteStep === 2 && (
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold transition-all disabled:opacity-40"
                  >
                    {loading ? 'Sending...' : 'Send Invitation'}
                  </button>
                )}
              </div>
            </div>
            </form>
            </div>
          </div>
        </div>
      )}

      {/* Edit Member Modal */}
      {editMember && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-primary/70 animate-fadeIn" onClick={closeEditMember}>
          <div className="fixed inset-0 bg-primary/70" />
          <div className="relative z-61 bg-surface-container-lowest w-full max-w-md rounded-2xl border border-surface-container-high shadow-xl overflow-hidden flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <div className="bg-surface-container-low p-5 border-b border-surface-container-high">
              <h3 className="font-headline-sm text-base font-bold text-primary">Edit Member</h3>
              <p className="text-xs text-on-surface-variant mt-1">{editMember.role.replace('_', ' ').toUpperCase()}</p>
            </div>
            <div className="flex-1 overflow-y-auto p-6 min-h-0">
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Company Role</label>
                  <select
                    value={editMember.role}
                    onChange={(e) => setEditMember({ ...editMember, role: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high"
                  >
                    {ROLE_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Status</label>
                  <select
                    value={editMember.status}
                    onChange={(e) => setEditMember({ ...editMember, status: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high"
                  >
                    <option value="active">Active</option>
                    <option value="pending">Pending</option>
                    <option value="invited">Invited</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-between pt-4 border-t border-surface-container-high px-6 pb-6">
              <button
                type="button"
                onClick={closeEditMember}
                className="px-4 py-2 rounded-full border border-surface-container-high text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEditMember}
                disabled={loading}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold transition-all disabled:opacity-40"
              >
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}