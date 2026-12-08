import React, { useState, useEffect } from 'react';
import { authAPI, uploadsAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { getUserAvatarUrl } from '../../utils/avatar';

const COMPANY_SIZE_OPTIONS = [
  '1-10 employees',
  '11-50 employees',
  '51-200 employees',
  '201-500 employees',
  '501-1000 employees',
  '1001-5000 employees',
  '5000+ employees',
];

const INDUSTRY_OPTIONS = [
  'Technology',
  'Finance',
  'Healthcare',
  'Education',
  'Retail',
  'Manufacturing',
  'Real Estate',
  'Transportation',
  'Media & Entertainment',
  'Professional Services',
  'Non-Profit',
  'Government',
  'Other',
];

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function EmployerCompanyProfilePage({ onNavigate }) {
  const { showSuccess, showError } = useToast();
  const [profile, setProfile] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [formData, setFormData] = useState({});

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const res = await authAPI.me();
      setProfile(res.data);
      setFormData({
        full_name: res.data.full_name || '',
        email: res.data.email || '',
        company_name: res.data.company_name || '',
        industry: res.data.industry || '',
        company_size: res.data.company_size || '',
        phone: res.data.phone || '',
        country_code: res.data.country_code || '',
        headline: res.data.headline || '',
        professional_summary: res.data.professional_summary || '',
        location: res.data.location || '',
        city: res.data.city || '',
        state: res.data.state || '',
        country: res.data.country || '',
        linkedin_url: res.data.linkedin_url || '',
        avatar_url: res.data.avatar_url || '',
      });
    } catch (err) {
      showError('Failed to load company profile');
    }
  };

  const handleInputChange = (key, value) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updatePayload = {
        full_name: formData.full_name,
        company_name: formData.company_name,
        company_size: formData.company_size,
        industry: formData.industry,
        phone: formData.phone,
        country_code: formData.country_code,
        headline: formData.headline,
        professional_summary: formData.professional_summary,
        location: formData.location,
        city: formData.city,
        state: formData.state,
        country: formData.country,
        linkedin_url: formData.linkedin_url,
      };
      const res = await authAPI.updateProfile(updatePayload);
      setProfile(prev => ({ ...prev, ...res.data }));
      setFormData(prev => ({ ...prev, ...res.data }));
      setIsEditing(false);
      showSuccess('Company profile updated successfully');
    } catch (err) {
      showError(err?.response?.data?.detail || 'Failed to update company profile');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarUploading(true);
    try {
      const res = await uploadsAPI.uploadAvatar(file);
      const avatarUrl = res.data.avatar_url || res.data.url;
      setProfile(prev => ({ ...prev, avatar_url: avatarUrl }));
      setFormData(prev => ({ ...prev, avatar_url: avatarUrl }));
      await authAPI.updateProfile({ avatar_url: avatarUrl });
      showSuccess('Company logo updated');
    } catch (err) {
      showError('Failed to upload company logo');
    } finally {
      setAvatarUploading(false);
      e.target.value = '';
    }
  };

  if (!profile) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-on-surface-variant text-sm">Loading company profile...</p>
        </div>
      </div>
    );
  }

  const avatarUrl = getUserAvatarUrl(profile);
  const roleLabel = profile.role ? profile.role.replace('_', ' ') : 'Employer';

  return (
    <div className="w-full pt-24 pb-16 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-surface-container-high/60">
        <div>
          <span className="font-label-caps text-xs uppercase text-secondary font-bold tracking-widest">
            Company Profile
          </span>
          <h1 className="font-headline-lg text-2xl sm:text-3xl text-primary font-bold mt-1">
            {profile.company_name || 'Company Profile'}
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            Manage your company's public profile and branding visible to candidates.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isEditing ? (
            <button
              onClick={() => setIsEditing(false)}
              className="px-4 py-2.5 rounded-full border border-surface-container-high text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors"
            >
              Cancel
            </button>
          ) : (
            <button
              onClick={() => setIsEditing(true)}
              className="px-4 py-2.5 rounded-full bg-surface-container-low hover:bg-surface-container text-xs font-bold text-primary transition-colors border border-surface-container-high"
            >
              Edit Profile
            </button>
          )}
          <button
            onClick={() => onNavigate('employer_dashboard')}
            className="px-4 py-2.5 rounded-full bg-surface-container-low hover:bg-surface-container text-xs font-bold text-primary transition-colors border border-surface-container-high"
          >
            Back to Dashboard
          </button>
        </div>
      </div>

      {isEditing ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high/80 shadow-xs p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <label className="font-semibold text-on-surface text-sm">Company Logo</label>
              <div className="flex items-center gap-4">
                <div className="relative">
                  <img
                    src={avatarUrl}
                    alt="Company Logo"
                    className="w-24 h-24 rounded-2xl object-cover border border-surface-container-high bg-surface-container-low"
                    onError={(e) => {
                      e.currentTarget.src = 'https://cdn-icons-png.flaticon.com/512/869/869074.png';
                    }}
                  />
                  {avatarUploading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm rounded-2xl">
                      <div className="w-6 h-6 rounded-full border-2 border-white border-t-transparent rounded-full animate-spin" />
                    </div>
                  )}
                  <button
                    onClick={() => document.getElementById('avatar-input').click()}
                    className="absolute bottom-0 right-0 bg-primary text-secondary-container p-1.5 rounded-full hover:bg-secondary-container transition-colors"
                    title="Change logo"
                  >
                    <span className="material-symbols-outlined text-xs">camera_alt</span>
                  </button>
                  <input
                    id="avatar-input"
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                    Representative Name
                  </label>
                  <input
                    type="text"
                    value={formData.full_name || ''}
                    onChange={(e) => handleInputChange('full_name', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high disabled:bg-surface-container-low/50"
                    disabled={!isEditing}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                    Work Email
                  </label>
                  <input
                    type="email"
                    value={formData.email || ''}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high disabled:bg-surface-container-low/50"
                    disabled={!isEditing}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  value={formData.company_name || ''}
                  onChange={(e) => handleInputChange('company_name', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high disabled:bg-surface-container-low/50"
                  disabled={!isEditing}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  Industry
                </label>
                <select
                  value={formData.industry || ''}
                  onChange={(e) => handleInputChange('industry', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high disabled:bg-surface-container-low/50"
                  disabled={!isEditing}
                >
                  <option value="">Select industry</option>
                  {INDUSTRY_OPTIONS.map(ind => (
                    <option key={ind} value={ind}>{ind}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  Company Size
                </label>
                <select
                  value={formData.company_size || ''}
                  onChange={(e) => handleInputChange('company_size', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high disabled:bg-surface-container-low/50"
                  disabled={!isEditing}
                >
                  <option value="">Select company size</option>
                  {COMPANY_SIZE_OPTIONS.map(size => (
                    <option key={size} value={size}>{size}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                    Phone
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant">{formData.country_code || '+1'}</span>
                    <input
                      type="tel"
                      value={formData.phone || ''}
                      onChange={(e) => handleInputChange('phone', e.target.value)}
                      className="w-full px-3.5 py-2.5 pl-10 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high disabled:bg-surface-container-low/50"
                      disabled={!isEditing}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                    Headline / Tagline
                  </label>
                  <input
                    type="text"
                    value={formData.headline || ''}
                    onChange={(e) => handleInputChange('headline', e.target.value)}
                    placeholder="e.g. Building the future of AI"
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high disabled:bg-surface-container-low/50"
                    disabled={!isEditing}
                  />
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
              Company Description
            </label>
            <textarea
              value={formData.professional_summary || ''}
              onChange={(e) => handleInputChange('professional_summary', e.target.value)}
              rows={4}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high disabled:bg-surface-container-low/50"
              placeholder="Tell candidates about your company, mission, and culture..."
              disabled={!isEditing}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Location
              </label>
              <input
                type="text"
                value={formData.location || ''}
                onChange={(e) => handleInputChange('location', e.target.value)}
                placeholder="e.g. Vadodara, Gujarat, India"
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high disabled:bg-surface-container-low/50"
                disabled={!isEditing}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                City
              </label>
              <input
                type="text"
                value={formData.city || ''}
                onChange={(e) => handleInputChange('city', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high disabled:bg-surface-container-low/50"
                disabled={!isEditing}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Country
              </label>
              <input
                type="text"
                value={formData.country || ''}
                onChange={(e) => handleInputChange('country', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high disabled:bg-surface-container-low/50"
                disabled={!isEditing}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                LinkedIn URL
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant">linkedin.com/in/</span>
                <input
                  type="url"
                  value={formData.linkedin_url || ''}
                  onChange={(e) => handleInputChange('linkedin_url', e.target.value)}
                  className="w-full px-3.5 py-2.5 pl-10 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high disabled:bg-surface-container-low/50"
                  disabled={!isEditing}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-surface-container-high">
            <button
              type="button"
              onClick={() => { setIsEditing(false); loadProfile(); }}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl border border-surface-container-high text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-primary text-secondary-container text-xs font-bold shadow-xs hover:bg-secondary-container transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high/80 shadow-xs p-5">
              <div className="flex flex-col items-center gap-4 mb-4">
                <div className="w-32 h-32 rounded-2xl object-cover border border-surface-container-high bg-surface-container-low relative">
                  <img
                    src={avatarUrl}
                    alt="Company Logo"
                    className="w-full h-full rounded-2xl object-cover"
                    onError={(e) => {
                      e.currentTarget.src = 'https://cdn-icons-png.flaticon.com/512/869/869074.png';
                    }}
                  />
                  {profile.company_verified && (
                    <div className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg border-2 border-surface-container-lowest">
                      <span className="material-symbols-outlined text-[10px] text-white">verified</span>
                    </div>
                  )}
                </div>
                <div>
                  <h2 className="font-headline-md text-lg font-bold text-primary">{profile.company_name || 'Unnamed Company'}</h2>
                  {profile.headline && <p className="text-xs text-on-surface-variant italic text-center">{profile.headline}</p>}
                </div>
              </div>

              {profile.industry && (
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block mb-1">Industry</span>
                  <p className="text-sm text-on-surface">{profile.industry}</p>
                </div>
              )}
              {profile.company_size && (
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block mb-1">Company Size</span>
                  <p className="text-sm text-on-surface">{profile.company_size}</p>
                </div>
              )}
              {profile.phone && (
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block mb-1">Contact Phone</span>
                  <p className="text-sm text-on-surface">{profile.country_code ? profile.country_code + ' ' : ''}{profile.phone}</p>
                </div>
              )}
              <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block mb-1">Member Since</span>
                <p className="text-sm text-on-surface">{formatDate(profile.created_at)}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high/80 shadow-xs p-5 sm:p-6">
              <div className="flex items-center justify-between mb-5">
                <h3 className="font-headline-sm text-base font-bold text-primary">Company Overview</h3>
                {profile.company_verified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                    <span className="material-symbols-outlined text-xs">verified</span> Verified Employer
                  </span>
                )}
              </div>
              {profile.professional_summary ? (
                <div className="prose prose-sm max-w-none text-on-surface-variant whitespace-pre-wrap mb-6">
                  {profile.professional_summary.split('\n\n').map((para, i) => (
                    <p key={i} className="mb-3 last:mb-0">{para}</p>
                  ))}
                </div>
              ) : (
                <div className="bg-surface-container-low rounded-xl p-5 text-center text-on-surface-variant italic text-sm">
                  No company description added yet.
                </div>
              )}
            </div>

            <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high/80 shadow-xs p-5 sm:p-6">
              <h3 className="font-headline-sm text-base font-bold text-primary mb-4">Contact &amp; Location</h3>
              <div className="space-y-3">
                {profile.email && (
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-sm text-primary">email</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-on-surface">{profile.email}</p>
                      <p className="text-[11px] text-on-surface-variant">Work email</p>
                    </div>
                  </div>
                )}
                {profile.phone && (
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-sm text-primary">phone</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-on-surface">{profile.country_code ? profile.country_code + ' ' : ''}{profile.phone}</p>
                      <p className="text-[11px] text-on-surface-variant">Contact phone</p>
                    </div>
                  </div>
                )}
                {(profile.location || profile.city || profile.country) && (
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-sm text-primary">location_on</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-on-surface">
                        {[profile.location, profile.city, profile.country].filter(Boolean).join(', ') || '—'}
                      </p>
                      <p className="text-[11px] text-on-surface-variant">Company location</p>
                    </div>
                  </div>
                )}
                {profile.linkedin_url && (
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-sm text-primary">link</span>
                    </div>
                    <div>
                      <a
                        href={profile.linkedin_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        {profile.linkedin_url}
                      </a>
                      <p className="text-[11px] text-on-surface-variant">Company LinkedIn</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
