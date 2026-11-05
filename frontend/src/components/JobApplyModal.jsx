import React, { useState } from 'react';
import { uploadsAPI, applicationsAPI } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function JobApplyModal({ job, isOpen, onClose, onApplySuccess }) {
  const { showError, showSuccess } = useToast();
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeName, setResumeName] = useState(null);
  const [coverNote, setCoverNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [profileErrors, setProfileErrors] = useState([]);

  const storedUser = localStorage.getItem('jobify_user');
  const user = storedUser ? JSON.parse(storedUser) : null;

  if (!isOpen || !job) return null;

  // Validate user profile completeness before allowing application
  const validateProfile = () => {
    const errors = [];
    if (!user) {
      errors.push('You must be logged in to apply.');
      return errors;
    }
    if (!user.skills || user.skills.length === 0) {
      errors.push('Skills are missing from your profile. Please add skills in your profile settings.');
    }
    if (!user.bio || user.bio.trim().length === 0) {
      errors.push('Professional bio is missing from your profile.');
    }
    if (!user.location || user.location.trim().length === 0) {
      errors.push('Location is missing from your profile.');
    }
    if (!user.experience || user.experience.trim().length === 0) {
      errors.push('Experience level is missing from your profile.');
    }
    if (!user.resume_url) {
      errors.push('No resume on file. Please upload a resume before applying.');
    }
    return errors;
  };

  const handleResumeChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setResumeFile(e.target.files[0]);
      setResumeName(e.target.files[0].name);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Run profile completeness validation first
    const errors = validateProfile();
    if (errors.length > 0) {
      setProfileErrors(errors);
      return;
    }
    setProfileErrors([]);

    if (!user) {
      showError('You must be logged in to apply.');
      return;
    }

    setSubmitted(true);
    setUploading(true);

    try {
      let resumeUrl = user.resume_url || null;

      // Upload resume if a new file was selected
      if (resumeFile) {
        const uploadRes = await uploadsAPI.uploadResume(resumeFile);
        resumeUrl = uploadRes.data.resume_url;
      }

      // Create application via backend API
      const appRes = await applicationsAPI.create({
        job_id: job.id,
        resume_url: resumeUrl,
        cover_letter: coverNote || '',
      });

      const newApp = {
        ...appRes.data,
        job_id: job.id,
        job_title: job.title,
        company_name: job.company_name,
        cover_letter: coverNote || '',
        resume_url: resumeUrl,
        seeker_id: user.id,
        seeker_name: user.full_name,
        seeker_email: user.email,
        status: 'applied',
      };

      if (onApplySuccess) {
        onApplySuccess(newApp);
      }
      showSuccess(`Application successfully submitted to ${job.company_name}!`);
    } catch (err) {
      console.error('Application failed:', err);
      showError(err.response?.data?.detail || 'Application failed. Please try again.');
    } finally {
      setSubmitted(false);
      setUploading(false);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/70 backdrop-blur-sm animate-fadeIn">
      <div className="bg-surface-container-lowest w-full max-w-xl rounded-2xl shadow-[0_24px_50px_-12px_rgba(20,48,34,0.3)] border border-surface-container-high overflow-hidden">
        
        {/* Header */}
        <div className="bg-primary-container p-6 text-on-primary relative">
          <button 
            onClick={onClose}
            className="absolute top-5 right-5 text-on-primary-container hover:text-on-primary p-1 rounded-full hover:bg-surface-container-lowest/10 transition-colors"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
          
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/20 text-secondary-container text-xs font-bold uppercase tracking-wider mb-2">
            <span className="material-symbols-outlined text-sm">bolt</span> Direct Fast-Track Application
          </div>
          <h2 className="font-headline-md text-xl font-bold text-on-primary">{job.title}</h2>
          <p className="text-on-primary-container text-sm mt-0.5">{job.company_name} • {job.location}</p>
        </div>

        {/* Content Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Profile Completeness Check */}
          {profileErrors.length > 0 && (
            <div className="mb-4 bg-rose-50 border border-rose-200 rounded-xl p-3 text-rose-800 text-xs transition-all duration-300 ease-out animate-fadeIn">
              <span className="material-symbols-outlined text-rose-600 text-base mr-2">error</span>
              <span className="font-semibold block">Profile Incomplete — Cannot Apply</span>
              <ul className="mt-1.5 list-disc list-inside text-rose-700 text-xs space-y-1">
                {profileErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
              <p className="mt-1.5 text-[10px] text-rose-600/80 font-bold">
                Please complete your profile ({profileErrors.length} missing field{profileErrors.length > 1 ? 's' : ''}) before applying.
              </p>
            </div>
          )}

          {/* Applicant Info (from Profile) */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Applicant Name
              </label>
              <input 
                type="text" 
                disabled 
                value={user ? user.full_name : 'Loading...'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface text-sm border border-surface-container-high cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Verified Email
              </label>
              <input 
                type="email" 
                disabled 
                value={user ? user.email : 'Loading...'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface text-sm border border-surface-container-high cursor-not-allowed"
              />
            </div>
          </div>

          {/* Resume Upload Section */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
              Executive Resume / CV
            </label>
            <div className="flex items-center justify-between p-3.5 rounded-xl border-2 border-dashed border-surface-container-highest hover:border-primary/40 bg-surface-container-lowest transition-colors">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-lg bg-primary-container/10 text-primary-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-2xl">description</span>
                </span>
                <div>
                  <p className="text-sm font-semibold text-primary">{resumeName || (user?.resume_url ? 'Existing resume on profile' : 'No resume selected')}</p>
                  <p className="text-xs text-on-surface-variant">PDF • DOCX • DOC</p>
                </div>
              </div>
              <label className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold text-primary cursor-pointer hover:bg-surface-container transition-colors">
                <input type="file" accept=".pdf,.docx,.doc" onChange={handleResumeChange} className="hidden" />
                {uploading ? (
                  <div className="flex items-center gap-1.5">
                    <div className="relative w-4 h-4">
                      <svg className="animate-spin h-full w-full text-primary" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                    </div>
                    <span className="text-xs font-bold text-primary">Uploading</span>
                  </div>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-sm">upload</span>
                    <span>Choose File</span>
                  </>
                )}
              </label>
            </div>
          </div>

          {/* Direct Note to Hiring Lead */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
              Pitch / Brief Note to Hiring Manager <span className="text-on-surface-variant/70 font-normal">(Optional)</span>
            </label>
            <textarea
              rows={3}
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              placeholder="Highlight relevant architectural wins, systems scaled, or why this mission resonates..."
              className="w-full px-4 py-2.5 rounded-xl border border-surface-container-high focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm placeholder:text-outline bg-surface-container-lowest"
            />
          </div>

          {/* Salary Expectation alignment */}
          <div className="p-3.5 rounded-xl bg-surface-container-low flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-lg">verified</span>
              <span className="text-xs font-semibold text-on-surface">Upfront Target Compensation</span>
            </div>
            <span className="text-xs font-bold text-primary">{job.salary_range}</span>
          </div>

          {/* CTA Footer */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full font-label-md text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitted || uploading || profileErrors.length > 0}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-md text-xs font-bold transition-all shadow-[0_4px_16px_rgba(204,242,26,0.35)] cursor-pointer"
            >
              {submitted || uploading ? (
                <>
                  <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
                  <span>Processing Application...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-base">send</span>
                  <span>Confirm & Send Application</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
