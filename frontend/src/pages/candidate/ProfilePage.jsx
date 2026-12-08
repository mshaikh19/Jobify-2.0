import React, { useState, useEffect } from 'react';
import { authAPI, uploadsAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import CustomSelect from '../../components/CustomSelect';
import SkillSelector from '../../components/SkillSelector';

const SENIORITY_OPTIONS = ['Junior', 'Mid', 'Senior', 'Staff', 'Principal', 'Director', 'VP', 'C-Level'];
const WORK_ARRANGEMENT_OPTIONS = ['On-site', 'Remote', 'Hybrid', 'Flexible'];
const EMPLOYMENT_STATUS_OPTIONS = ['Employed', 'Seeking', 'Freelance', 'Student', 'Not specified'];
const EXPERIENCE_OPTIONS = ['0-1 year', '1-3 years', '3-5 years', '5-7 years', '7-10 years', '10-15 years', '15+ years'];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function emptyOrValue(value) {
  return value && value.toString().trim() ? value : '—';
}

function renderSkills(skills) {
  if (!skills || skills.length === 0) return <span className="text-on-surface-variant italic">No skills added</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {skills.map((skill, idx) => (
        <span key={idx} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-medium">
          {skill}
        </span>
      ))}
    </div>
  );
}

function renderLinks(links) {
  if (!links || Object.keys(links).filter(k => links[k]).length === 0) return <span className="text-on-surface-variant italic">No links added</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {links.linkedin_url && <a href={links.linkedin_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-medium ring-1 ring-blue-200"><span className="material-symbols-outlined text-sm">link</span> LinkedIn</a>}
      {links.github_url && <a href={links.github_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-800 text-white text-xs font-medium"><span className="material-symbols-outlined text-sm">code</span> GitHub</a>}
      {links.portfolio_url && <a href={links.portfolio_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-50 text-green-700 text-xs font-medium ring-1 ring-green-200"><span className="material-symbols-outlined text-sm">globe</span> Portfolio</a>}
      {links.resume_url && <a href={links.resume_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-medium ring-1 ring-purple-200"><span className="material-symbols-outlined text-sm">description</span> Resume</a>}
    </div>
  );
}

export default function ProfilePage({ user: initialUser, _onNavigate, onUpdateUser }) {
  const { showSuccess, showError } = useToast();
  const [user, setUser] = useState(initialUser);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [formData, setFormData] = useState({});

  useEffect(() => {
    if (initialUser) {
      setUser(initialUser);
      setFormData(initialUser);
    }
  }, [initialUser]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showError('Please select an image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showError('Image must be less than 5MB');
      return;
    }
    setAvatarUploading(true);
    try {
      const res = await uploadsAPI.uploadAvatar(file);
      const newUrl = res.data.avatar_url;
      setFormData(prev => ({ ...prev, avatar_url: newUrl }));
      setUser(prev => ({ ...prev, avatar_url: newUrl }));
      onUpdateUser?.({ ...user, avatar_url: newUrl });
      showSuccess('Profile picture updated');
    } catch (err) {
      showError('Failed to upload avatar');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updateData = {
        full_name: formData.full_name,
        headline: formData.headline,
        professional_summary: formData.professional_summary,
        bio: formData.bio,
        location: formData.location,
        city: formData.city,
        state: formData.state,
        country: formData.country,
        phone: formData.phone,
        country_code: formData.country_code,
        linkedin_url: formData.linkedin_url,
        github_url: formData.github_url,
        portfolio_url: formData.portfolio_url,
        resume_url: formData.resume_url,
        skills: formData.skills,
        seniority: formData.seniority,
        work_arrangement: formData.work_arrangement,
        employment_status: formData.employment_status,
        total_experience: formData.total_experience,
        current_job_title: formData.current_job_title,
        current_company: formData.current_company,
        experience: formData.experience,
        education: formData.education,
        institution_name: formData.institution_name,
        degree: formData.degree,
        field_of_study: formData.field_of_study,
        start_year: formData.start_year,
        graduation_year: formData.graduation_year,
        education_status: formData.education_status,
        grade_cgpa_percentage: formData.grade_cgpa_percentage,
        discoverable_to_recruiters: formData.discoverable_to_recruiters,
        email_notifications: formData.email_notifications,
        profile_visibility: formData.profile_visibility,
      };
      const res = await authAPI.updateProfile(updateData);
      setUser(res.data);
      setFormData(res.data);
      setIsEditing(false);
      onUpdateUser?.(res.data);
      showSuccess('Profile saved successfully');
    } catch (err) {
      showError(err.response?.data?.detail || 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData(user);
    setIsEditing(false);
  };

  const tabs = [
    { id: 'basic', label: 'Overview', icon: 'person' },
    { id: 'professional', label: 'Professional', icon: 'work' },
    { id: 'education', label: 'Education', icon: 'school' },
    { id: 'skills', label: 'Skills', icon: 'psychology' },
    { id: 'links', label: 'Links', icon: 'link' },
    { id: 'preferences', label: 'Preferences', icon: 'settings' },
  ];

  const renderDisplayField = (label, value) => (
    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50 last:border-0">
      <dt className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">{label}</dt>
      <dd className="flex-1 text-sm text-on-surface">{emptyOrValue(value)}</dd>
    </div>
  );

  const renderEditField = (label, field, type = 'text', options = null, placeholder = '') => (
    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50 last:border-0">
      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">{label}</label>
      <div className="flex-1">
        {options ? (
          <CustomSelect
            value={formData[field] || ''}
            onChange={(v) => handleInputChange(field, v)}
            options={options.map(o => ({ value: o, label: o }))}
            placeholder={placeholder}
            bordered
          />
        ) : type === 'textarea' ? (
          <textarea
            rows={4}
            value={formData[field] || ''}
            onChange={(e) => handleInputChange(field, e.target.value)}
            placeholder={placeholder}
            className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
          />
        ) : (
          <input
            type={type}
            value={formData[field] || ''}
            onChange={(e) => handleInputChange(field, e.target.value)}
            placeholder={placeholder}
            className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="w-full pt-20 pb-12 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="bg-surface-container-lowest rounded-3xl p-6 sm:p-8 border border-surface-container-high shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <label className="relative cursor-pointer">
              <img
                src={user?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.full_name || 'User')}&background=0D7377&color=fff&size=128`}
                alt="Profile"
                className="w-24 h-24 rounded-2xl object-cover ring-2 ring-primary/10 bg-surface-container-low"
              />
              {isEditing && (
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  disabled={avatarUploading}
                />
              )}
              {avatarUploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-2xl">
                  <span className="material-symbols-outlined animate-spin text-white text-3xl">cloud_upload</span>
                </div>
              )}
            </label>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="font-headline-lg text-2xl font-bold text-primary">Profile</h1>
                {isEditing && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-bold">Editing</span>
                )}
              </div>
              <p className="text-xs text-on-surface-variant mt-1">{user?.role?.replace('_', ' ')} • Member since {formatDate(user?.created_at)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {!isEditing ? (
              <button
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed text-xs font-bold transition-all shadow-[0_4px_16px_rgba(204,242,26,0.35)]"
              >
                <span className="material-symbols-outlined text-base">edit</span>
                <span>Edit Profile</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCancel}
                  disabled={saving}
                  className="px-4 py-2.5 rounded-full text-xs font-bold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed text-xs font-bold transition-all shadow-[0_4px_16px_rgba(204,242,26,0.35)] disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-base">save</span>
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high shadow-xs overflow-hidden">
        <div className="flex overflow-x-auto border-b border-surface-container-high pb-1 px-4 py-2" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap mx-1 ${
                activeTab === tab.id
                  ? 'bg-primary text-secondary-container shadow-sm'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-primary'
              }`}
            >
              <span className="material-symbols-outlined text-sm">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="p-6 space-y-6">
          {/* Basic Info Tab */}
          {activeTab === 'basic' && (
            <div className="space-y-0">
              {isEditing ? (
                <>
                  {renderEditField('Full Name', 'full_name', 'text', null, 'Your full name')}
                  {renderEditField('Professional Headline', 'headline', 'text', null, 'e.g., Senior Full Stack Engineer | React & Node.js')}
                  {renderEditField('Professional Summary', 'professional_summary', 'textarea', null, 'A brief summary of your experience, expertise, and career goals...')}
                  {renderEditField('Location', 'location', 'text', null, 'e.g., San Francisco, CA')}
                  <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50 last:border-0">
                    <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Phone</label>
                    <div className="flex gap-2 flex-1">
                      <input
                        type="text"
                        value={formData.country_code || '+1'}
                        onChange={(e) => handleInputChange('country_code', e.target.value)}
                        placeholder="+1"
                        className="w-20 px-3.5 py-2.5 rounded-xl border border-surface-container-high bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                      <input
                        type="tel"
                        value={formData.phone || ''}
                        onChange={(e) => handleInputChange('phone', e.target.value)}
                        placeholder="Phone number"
                        className="flex-1 px-3.5 py-2.5 rounded-xl border border-surface-container-high bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">City</label>
                      <input type="text" value={formData.city || ''} onChange={(e) => handleInputChange('city', e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">State</label>
                      <input type="text" value={formData.state || ''} onChange={(e) => handleInputChange('state', e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Country</label>
                      <input type="text" value={formData.country || ''} onChange={(e) => handleInputChange('country', e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {renderDisplayField('Full Name', user?.full_name)}
                  {renderDisplayField('Professional Headline', user?.headline)}
                  {renderDisplayField('Professional Summary', user?.professional_summary || user?.bio)}
                  {renderDisplayField('Location', user?.location)}
                  {renderDisplayField('Phone', user?.country_code && user?.phone ? `${user.country_code} ${user.phone}` : user?.phone)}
                  {renderDisplayField('City', user?.city)}
                  {renderDisplayField('State', user?.state)}
                  {renderDisplayField('Country', user?.country)}
                </>
              )}
            </div>
          )}

          {/* Professional Tab */}
          {activeTab === 'professional' && (
            <div className="space-y-0">
              {isEditing ? (
                <>
                  {renderEditField('Current Job Title', 'current_job_title', 'text', null, 'e.g., Senior Software Engineer')}
                  {renderEditField('Current Company', 'current_company', 'text', null, 'e.g., Google')}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Seniority</label>
                      <CustomSelect value={formData.seniority || ''} onChange={(v) => handleInputChange('seniority', v)} options={SENIORITY_OPTIONS.map(o => ({ value: o, label: o }))} placeholder="Select seniority" bordered />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Work Arrangement</label>
                      <CustomSelect value={formData.work_arrangement || ''} onChange={(v) => handleInputChange('work_arrangement', v)} options={WORK_ARRANGEMENT_OPTIONS.map(o => ({ value: o, label: o }))} placeholder="Select arrangement" bordered />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Employment Status</label>
                      <CustomSelect value={formData.employment_status || ''} onChange={(v) => handleInputChange('employment_status', v)} options={EMPLOYMENT_STATUS_OPTIONS.map(o => ({ value: o, label: o }))} placeholder="Select status" bordered />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Total Experience</label>
                      <CustomSelect value={formData.total_experience || ''} onChange={(v) => handleInputChange('total_experience', v)} options={EXPERIENCE_OPTIONS.map(o => ({ value: o, label: o }))} placeholder="Select experience" bordered />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Experience Details</label>
                      <textarea rows={3} value={formData.experience || ''} onChange={(e) => handleInputChange('experience', e.target.value)} placeholder="Brief description of your professional experience..." className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none" />
                    </div>
                  </div>
                  {renderEditField('Company Name', 'company_name', 'text', null, 'Company Name')}
                  {renderEditField('Company Size', 'company_size', 'text', null, 'Company Size')}
                  {renderEditField('Industry', 'industry', 'text', null, 'Industry')}
                </>
              ) : (
                <>
                  {renderDisplayField('Current Job Title', user?.current_job_title)}
                  {renderDisplayField('Current Company', user?.current_company)}
                  {renderDisplayField('Seniority', user?.seniority)}
                  {renderDisplayField('Work Arrangement', user?.work_arrangement)}
                  {renderDisplayField('Employment Status', user?.employment_status)}
                  {renderDisplayField('Total Experience', user?.total_experience)}
                  {renderDisplayField('Experience Details', user?.experience)}
                  {renderDisplayField('Company Name', user?.company_name)}
                  {renderDisplayField('Company Size', user?.company_size)}
                  {renderDisplayField('Industry', user?.industry)}
                </>
              )}
            </div>
          )}

          {/* Education Tab */}
          {activeTab === 'education' && (
            <div className="space-y-0">
              {isEditing ? (
                <>
                  {renderEditField('Institution', 'institution_name', 'text', null, 'University / Institute name')}
                  {renderEditField('Degree', 'degree', 'text', null, 'e.g., B.Sc. Computer Science')}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Field of Study</label>
                      <input type="text" value={formData.field_of_study || ''} onChange={(e) => handleInputChange('field_of_study', e.target.value)} placeholder="Major / Specialization" className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Start Year</label>
                      <input type="text" value={formData.start_year || ''} onChange={(e) => handleInputChange('start_year', e.target.value)} placeholder="YYYY" className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Graduation Year</label>
                      <input type="text" value={formData.graduation_year || ''} onChange={(e) => handleInputChange('graduation_year', e.target.value)} placeholder="YYYY" className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Education Status</label>
                      <CustomSelect value={formData.education_status || ''} onChange={(v) => handleInputChange('education_status', v)} options={[{ value: 'completed', label: 'Completed' }, { value: 'in_progress', label: 'In Progress' }, { value: 'dropped_out', label: 'Discontinued' }].map(o => ({ value: o.value, label: o.label }))} placeholder="Select status" bordered />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                      <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Grade / CGPA / %</label>
                      <input type="text" value={formData.grade_cgpa_percentage || ''} onChange={(e) => handleInputChange('grade_cgpa_percentage', e.target.value)} placeholder="e.g., 8.5/10, 3.8/4.0, 85%" className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                  </div>
                  {renderEditField('Education Summary', 'education', 'textarea', null, 'Additional education details, honors, relevant coursework...')}
                </>
              ) : (
                <>
                  {renderDisplayField('Institution', user?.institution_name)}
                  {renderDisplayField('Degree', user?.degree)}
                  {renderDisplayField('Field of Study', user?.field_of_study)}
                  {renderDisplayField('Start Year', user?.start_year)}
                  {renderDisplayField('Graduation Year', user?.graduation_year)}
                  {renderDisplayField('Education Status', user?.education_status)}
                  {renderDisplayField('Grade / CGPA / %', user?.grade_cgpa_percentage)}
                  {renderDisplayField('Education Summary', user?.education)}
                </>
              )}
            </div>
          )}

          {/* Skills Tab */}
          {activeTab === 'skills' && (
            <div className="space-y-0">
              {isEditing ? (
                <SkillSelector
                  label="Skills"
                  value={(formData.skills || []).map(s => ({ name: s, proficiency: 'Intermediate' }))}
                  onChange={(skills) => {
                    const skillNames = (skills || []).map(s => s.name);
                    handleInputChange('skills', skillNames);
                  }}
                  placeholder="Search skills..."
                  allowCustom={true}
                />
              ) : (
                <div className="flex flex-col sm:flex-row gap-3 py-3">
                  <dt className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Skills ({(user?.skills || []).length})</dt>
                  <dd className="flex-1">{renderSkills(user?.skills)}</dd>
                </div>
              )}
            </div>
          )}

          {/* Links Tab */}
          {activeTab === 'links' && (
            <div className="space-y-0">
              {isEditing ? (
                <>
                  {renderEditField('LinkedIn URL', 'linkedin_url', 'url', null, 'https://linkedin.com/in/yourname')}
                  {renderEditField('GitHub URL', 'github_url', 'url', null, 'https://github.com/yourname')}
                  {renderEditField('Portfolio / Website', 'portfolio_url', 'url', null, 'https://yourportfolio.com')}
                  {renderEditField('Resume URL', 'resume_url', 'url', null, 'https://drive.google.com/... or uploaded file URL')}
                </>
              ) : (
                <div className="flex flex-col sm:flex-row gap-3 py-3">
                  <dt className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Links</dt>
                  <dd className="flex-1">{renderLinks({ linkedin_url: user?.linkedin_url, github_url: user?.github_url, portfolio_url: user?.portfolio_url, resume_url: user?.resume_url })}</dd>
                </div>
              )}
            </div>
          )}

          {/* Preferences Tab */}
          {activeTab === 'preferences' && (
            <div className="space-y-0">
              {isEditing ? (
                <>
                  <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                    <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Discoverable to Recruiters</label>
                    <div className="flex items-center gap-4">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" checked={formData.discoverable_to_recruiters || false} onChange={(e) => handleInputChange('discoverable_to_recruiters', e.target.checked)} className="sr-only peer" />
                        <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      </label>
                      <span className="text-xs text-on-surface-variant">Allow recruiters to find your profile</span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                    <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Email Notifications</label>
                    <div className="flex items-center gap-4">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" checked={formData.email_notifications !== false} onChange={(e) => handleInputChange('email_notifications', e.target.checked)} className="sr-only peer" />
                        <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      </label>
                      <span className="text-xs text-on-surface-variant">Receive updates about applications and opportunities</span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                    <label className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Profile Visibility</label>
                    <CustomSelect value={formData.profile_visibility || 'public'} onChange={(v) => handleInputChange('profile_visibility', v)} options={[{ value: 'public', label: 'Public - Anyone can view' }, { value: 'recruiters', label: 'Recruiters Only' }, { value: 'private', label: 'Private - Hidden from all' }].map(o => ({ value: o.value, label: o.label }))} placeholder="Select visibility" bordered />
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                    <dt className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Discoverable to Recruiters</dt>
                    <dd className="flex items-center gap-4">
                      <div className={`w-5 h-5 rounded-full ${user?.discoverable_to_recruiters ? 'bg-emerald-500' : 'bg-surface-container-high'}`}></div>
                      <span className="text-sm text-on-surface">{user?.discoverable_to_recruiters ? 'Yes' : 'No'}</span>
                    </dd>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                    <dt className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Email Notifications</dt>
                    <dd className="flex items-center gap-4">
                      <div className={`w-5 h-5 rounded-full ${user?.email_notifications !== false ? 'bg-emerald-500' : 'bg-surface-container-high'}`}></div>
                      <span className="text-sm text-on-surface">{user?.email_notifications !== false ? 'Enabled' : 'Disabled'}</span>
                    </dd>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 py-3 border-b border-surface-container-high/50">
                    <dt className="sm:w-48 flex-shrink-0 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Profile Visibility</dt>
                    <dd className="text-sm text-on-surface capitalize">{user?.profile_visibility || 'public'}</dd>
                  </div>
                  <div className="pt-4 border-t border-surface-container-high">
                    <h3 className="font-semibold text-on-surface mb-3">Account Information</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div className="p-3 rounded-xl bg-surface-container-lowest"><p className="text-xs text-on-surface-variant">Email</p><p className="font-medium text-on-surface">{user?.email}</p></div>
                      <div className="p-3 rounded-xl bg-surface-container-lowest"><p className="text-xs text-on-surface-variant">Role</p><p className="font-medium text-on-surface capitalize">{user?.role?.replace('_', ' ')}</p></div>
                      <div className="p-3 rounded-xl bg-surface-container-lowest"><p className="text-xs text-on-surface-variant">Member Since</p><p className="font-medium text-on-surface">{formatDate(user?.created_at)}</p></div>
                      <div className="p-3 rounded-xl bg-surface-container-lowest"><p className="text-xs text-on-surface-variant">Last Updated</p><p className="font-medium text-on-surface">{formatDate(user?.updated_at)}</p></div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}