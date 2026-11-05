import React, { useState } from 'react';
import api, { uploadsAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

const STEPS = [
  { id: 'basics', label: 'Account Basics' },
  { id: 'details', label: 'Professional Details' },
  { id: 'avatar', label: 'Profile Picture' },
  { id: 'review', label: 'Review & Finish' },
];

export default function OnboardingPage({ onComplete, user }) {
  const { showError, showSuccess } = useToast();
  const [stepIndex, setStepIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const currentUser = user || (localStorage.getItem('jobify_user') ? JSON.parse(localStorage.getItem('jobify_user')) : null);
  const isEmployer = currentUser?.role === 'employer';

  // Form state seeded from existing user data
  const [form, setForm] = useState({
    full_name: currentUser?.full_name || '',
    email: currentUser?.email || '',
    role: currentUser?.role || (isEmployer ? 'employer' : 'job_seeker'),
    company_name: currentUser?.company_name || '',
    company_size: currentUser?.company_size || '',
    industry: currentUser?.industry || '',
    bio: currentUser?.bio || '',
    skills: Array.isArray(currentUser?.skills) ? currentUser?.skills.join(', ') : '',
    location: currentUser?.location || '',
    experience: currentUser?.experience || '',
  });

  const [avatarFile, setAvatarFile] = useState(null);

  const currentStep = STEPS[stepIndex];

  // Validation per step
  const validateStep = (step) => {
    const newErrors = {};
    if (step === 'basics') {
      if (!form.full_name || form.full_name.trim().length < 2) {
        newErrors.full_name = 'Full name is required (min 2 chars).';
      }
      if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
        newErrors.email = 'Valid email is required.';
      }
      if (!form.role) {
        newErrors.role = 'Please select your workspace intent.';
      }
      if (form.role === 'employer' && (!form.company_name || form.company_name.trim().length === 0)) {
        newErrors.company_name = 'Company name is required for employers.';
      }
    }
    if (step === 'details') {
      if (!form.bio || form.bio.trim().length === 0) {
        newErrors.bio = 'Professional bio is required.';
      }
      if (form.role === 'job_seeker' && (!form.skills || form.skills.trim().length === 0)) {
        newErrors.skills = 'At least one skill is required for job seekers.';
      }
      if (!form.location || form.location.trim().length === 0) {
        newErrors.location = 'Location is required.';
      }
      if (form.role === 'job_seeker' && (!form.experience || form.experience.trim().length === 0)) {
        newErrors.experience = 'Experience level is required for job seekers.';
      }
    }
    return newErrors;
  };

  const goNext = () => {
    const stepErrors = validateStep(currentStep.id);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    if (stepIndex < STEPS.length - 1) {
      setStepIndex(stepIndex + 1);
    }
  };

  const goPrev = () => {
    setErrors({});
    if (stepIndex > 0) {
      setStepIndex(stepIndex - 1);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const stepErrors = validateStep(currentStep.id);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }

    setLoading(true);
    try {
      const skillsList = form.skills
        .split(',')
        .map(s => s.trim())
        .filter(s => s.length > 0);

      // Update profile via backend
      await api.put('/api/v1/auth/profile', {
        full_name: form.full_name.trim(),
        company_name: form.role === 'employer' ? form.company_name.trim() : undefined,
        company_size: form.role === 'employer' ? (form.company_size.trim() || undefined) : undefined,
        industry: form.role === 'employer' ? (form.industry.trim() || undefined) : undefined,
        bio: form.bio.trim() || undefined,
        skills: skillsList,
        location: form.location.trim() || undefined,
        experience: form.role === 'job_seeker' ? (form.experience.trim() || undefined) : undefined,
      });

      // Upload avatar if selected
      if (avatarFile) {
        try {
          const avatarRes = await uploadsAPI.uploadAvatar(avatarFile);
          await api.put('/api/v1/auth/profile', { avatar_url: avatarRes.data.avatar_url });
        } catch (avatarErr) {
          console.warn('Avatar upload failed, continuing without avatar:', avatarErr);
        }
      }

      // Refresh local user data
      const updatedUser = await api.get('/api/v1/auth/me');
      const userData = updatedUser.data;
      localStorage.setItem('jobify_user', JSON.stringify(userData));

      showSuccess('Profile onboarding complete!');
      if (onComplete) {
        onComplete(userData);
      }
    } catch (err) {
      const msg = err.response?.data?.detail || 'Onboarding failed. Please try again.';
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  return (
    <div className="w-full min-h-screen bg-background px-4 sm:px-6 lg:px-8 py-8">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <span className="material-symbols-outlined text-primary text-lg">person_add</span>
            <h1 className="font-headline-lg text-2xl font-bold text-primary">Complete Your Profile</h1>
          </div>
          <p className="text-xs text-on-surface-variant">
            Help us personalize your experience. {isEmployer ? 'Set up your company profile.' : 'Set up your talent profile.'}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex justify-between text-[10px] uppercase font-bold text-on-surface-variant mb-2">
            {STEPS.map((s, i) => (
              <span key={s.id} className={`text-xs ${i <= stepIndex ? 'text-primary font-bold' : 'text-on-surface-variant/50'}`}>
                {s.label}
              </span>
            ))}
          </div>
          <div className="w-full bg-surface-container-low rounded-full h-2 overflow-hidden">
            <div className={`bg-secondary-container h-full rounded-full transition-all duration-500`} style={{ width: `${progress}%` }} />
          </div>
          <div className="flex justify-between text-[10px] text-on-surface-variant mt-1">
            <span>Step {stepIndex + 1} of {STEPS.length}</span>
          </div>
        </div>

        {/* Step Content */}
        <div className="bg-surface-container-lowest rounded-3xl p-6 sm:p-8 border border-surface-container-high/80 shadow-md min-h-[500px]">
          
          {/* STEP 1: BASICS */}
          {currentStep.id === 'basics' && (
            <form onSubmit={(e) => { e.preventDefault(); goNext(); }} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.full_name ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'}`}
                  />
                  {errors.full_name && <p className="mt-1 text-[10px] text-rose-600 font-bold">{errors.full_name}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                    Work Email *
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.email ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'}`}
                  />
                  {errors.email && <p className="mt-1 text-[10px] text-rose-600 font-bold">{errors.email}</p>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  Workspace Intent *
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-surface-container-low rounded-xl">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, role: 'job_seeker' })}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg transition-all text-xs font-bold ${
                      form.role === 'job_seeker'
                        ? 'bg-surface-container-lowest text-primary shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">person_search</span>
                    <span>Job Seeker</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, role: 'employer' })}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg transition-all text-xs font-bold ${
                      form.role === 'employer'
                        ? 'bg-surface-container-lowest text-primary shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">business_center</span>
                    <span>Employer / Hiring</span>
                  </button>
                </div>
              </div>

              {form.role === 'employer' && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    value={form.company_name}
                    onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                    placeholder="e.g. Vercel Architecture Labs"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.company_name ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'}`}
                  />
                  {errors.company_name && <p className="mt-1 text-[10px] text-rose-600 font-bold">{errors.company_name}</p>}
                </div>
              )}
            </form>
          )}

          {/* STEP 2: DETAILS */}
          {currentStep.id === 'details' && (
            <form onSubmit={(e) => { e.preventDefault(); goNext(); }} className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  Professional Bio / About *
                </label>
                <textarea
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder={isEmployer ? 'Describe your company, mission, and what you build...' : 'Describe your background, expertise, and career highlights...'}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.bio ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'}`}
                />
                {errors.bio && <p className="mt-1 text-[10px] text-rose-600 font-bold">{errors.bio}</p>}
              </div>

              {form.role === 'job_seeker' && (
                <>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                      Skills (comma-separated) *
                    </label>
                    <input
                      type="text"
                      value={form.skills}
                      onChange={(e) => setForm({ ...form, skills: e.target.value })}
                      placeholder="e.g. Python, React, System Design, AWS, Go"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.skills ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'}`}
                    />
                    {errors.skills && <p className="mt-1 text-[10px] text-rose-600 font-bold">{errors.skills}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                      Experience Level *
                    </label>
                    <select
                      value={form.experience}
                      onChange={(e) => setForm({ ...form, experience: e.target.value })}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none bg-surface-container-low ${errors.experience ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'}`}
                    >
                      <option value="">Select experience level</option>
                      <option value="Entry Level (0-2 years)">Entry Level (0-2 years)</option>
                      <option value="Mid Level (3-5 years)">Mid Level (3-5 years)</option>
                      <option value="Senior (6-10 years)">Senior (6-10 years)</option>
                      <option value="Staff / Principal (10+ years)">Staff / Principal (10+ years)</option>
                      <option value="Executive / VP / C-level">Executive / VP / C-level</option>
                    </select>
                    {errors.experience && <p className="mt-1 text-[10px] text-rose-600 font-bold">{errors.experience}</p>}
                  </div>
                </>
              )}

              {form.role === 'employer' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                      Company Size
                    </label>
                    <input
                      type="text"
                      value={form.company_size}
                      onChange={(e) => setForm({ ...form, company_size: e.target.value })}
                      placeholder="e.g. 51-200"
                      className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                      Industry
                    </label>
                    <input
                      type="text"
                      value={form.industry}
                      onChange={(e) => setForm({ ...form, industry: e.target.value })}
                      placeholder="e.g. AI Infrastructure"
                      className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  Location / City *
                </label>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder={isEmployer ? 'e.g. San Francisco, CA' : 'e.g. Remote (US/EU)'}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.location ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'}`}
                />
                {errors.location && <p className="mt-1 text-[10px] text-rose-600 font-bold">{errors.location}</p>}
              </div>
            </form>
          )}

          {/* STEP 3: AVATAR */}
          {currentStep.id === 'avatar' && (
            <div className="space-y-6">
              <div className="flex flex-col items-center gap-4">
                <div className="relative group">
                  <img
                    src={
                      avatarFile
                        ? URL.createObjectURL(avatarFile)
                        : `https://api.dicebear.com/7.x/${form.role === 'employer' ? 'jdentification' : 'avataaars'}/svg?seed=${encodeURIComponent(form.company_name || form.full_name || form.email || 'user')}&radius=50&backgroundColor=b6e3f4,c0aede,d1d4e9`
                    }
                    alt="Profile Picture"
                    onError={(e) => {
                      const seed = form.company_name || form.full_name || form.email || 'user';
                      e.currentTarget.src = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(seed)}&radius=50&backgroundColor=b6e3f4,c0aede,d1d4e9`;
                    }}
                    className="w-32 h-32 rounded-full object-contain border-2 border-surface-container-high bg-surface-container-low shadow-lg"
                  />
                  {avatarFile && (
                    <div className="absolute -bottom-3 -right-3 bg-secondary-container p-2 rounded-full shadow-lg">
                      <span className="material-symbols-outlined text-on-secondary-fixed text-sm">check_circle</span>
                    </div>
                  )}
                </div>
                <p className="text-xs text-on-surface-variant text-center">
                  {form.role === 'employer' ? 'Company brand mark' : 'Personal avatar'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  Upload Profile Picture (Optional)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setAvatarFile(e.target.files[0]);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
                {avatarFile && (
                  <p className="mt-1 text-[10px] text-on-surface-variant">{avatarFile.name} selected</p>
                )}
              </div>

              <p className="text-[10px] text-on-surface-variant/60 text-center">
                You can skip this and upload a picture later from your profile settings.
              </p>
            </div>
          )}

          {/* STEP 4: REVIEW */}
          {currentStep.id === 'review' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                  <span className="text-[10px] uppercase font-bold text-on-surface-variant block mb-1">Name</span>
                  <p className="text-sm font-bold text-primary">{form.full_name}</p>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                  <span className="text-[10px] uppercase font-bold text-on-surface-variant block mb-1">Email</span>
                  <p className="text-sm font-bold text-primary">{form.email}</p>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                  <span className="text-[10px] uppercase font-bold text-on-surface-variant block mb-1">Role</span>
                  <p className="text-sm font-bold text-primary">{form.role.replace('_', ' ')}</p>
                </div>
                {form.role === 'employer' && (
                  <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                    <span className="text-[10px] uppercase font-bold text-on-surface-variant block mb-1">Company</span>
                    <p className="text-sm font-bold text-primary">{form.company_name}</p>
                  </div>
                )}
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                  <span className="text-[10px] uppercase font-bold text-on-surface-variant block mb-1">Location</span>
                  <p className="text-sm font-bold text-primary">{form.location || '—'}</p>
                </div>
                {form.role === 'job_seeker' && (
                  <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                    <span className="text-[10px] uppercase font-bold text-on-surface-variant block mb-1">Skills</span>
                    <p className="text-sm font-bold text-primary">{form.skills || '—'}</p>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-secondary-container/10 border border-secondary-container/20">
                <span className="text-[10px] uppercase font-bold text-secondary block mb-2">Bio</span>
                <p className="text-sm text-on-surface-variant">{form.bio || '—'}</p>
              </div>

              {avatarFile && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                  <img
                    src={URL.createObjectURL(avatarFile)}
                    alt="Avatar preview"
                    className="w-12 h-12 rounded-full object-contain border border-surface-container-high"
                  />
                  <span className="text-xs text-on-surface-variant">Profile picture selected</span>
                </div>
              )}
            </div>
          )}

          {/* Navigation Footer */}
          <div className="mt-8 pt-6 border-t border-surface-container-low flex items-center justify-between">
            <button
              type="button"
              onClick={goPrev}
              disabled={stepIndex === 0 || loading}
              className="px-5 py-2.5 rounded-full font-label-md text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors disabled:opacity-50"
            >
              {stepIndex === 0 ? 'Skip' : 'Back'}
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={(e) => (stepIndex === STEPS.length - 1 ? handleSubmit(e) : goNext())}
                disabled={loading}
                className={`px-6 py-2.5 rounded-full font-label-md text-xs font-bold transition-all ${stepIndex === STEPS.length - 1 ? 'bg-secondary-container text-on-secondary-fixed shadow-[0_4px_16px_rgba(204,242,26,0.35)]' : 'bg-primary text-secondary-container shadow-xs'}`}
              >
                {stepIndex === STEPS.length - 1 ? (
                  <span className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-base">check_circle</span>
                    <span>Finish Onboarding</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <span>Next</span>
                    <span className="material-symbols-outlined text-base">arrow_forward</span>
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
