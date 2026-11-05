import React, { useState } from 'react';

export default function PostJobModal({ isOpen, onClose, onJobCreated }) {
  const [formData, setFormData] = useState({
    title: '',
    company_name: '',
    location: '',
    job_type: 'Full-Time',
    category: 'Engineering & Tech',
    salary_range: '',
    description: '',
    requirements: '',
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  if (!isOpen) return null;

  const validate = () => {
    const newErrors = {};
    if (!formData.title || formData.title.trim().length < 3) {
      newErrors.title = 'Job title must be at least 3 characters.';
    }
    if (!formData.company_name || formData.company_name.trim().length === 0) {
      newErrors.company_name = 'Company name is required.';
    }
    if (!formData.location || formData.location.trim().length === 0) {
      newErrors.location = 'Location is required.';
    }
    if (!formData.description || formData.description.trim().length < 10) {
      newErrors.description = 'Job description must be at least 10 characters.';
    }
    if (!formData.requirements || formData.requirements.trim().length === 0) {
      newErrors.requirements = 'At least one core requirement is required.';
    }
    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setLoading(true);

    try {
      const requirements = formData.requirements
        .split('\n')
        .filter(r => r.trim().length > 0);

      const newJob = {
        title: formData.title.trim(),
        company_name: formData.company_name.trim(),
        location: formData.location.trim(),
        job_type: formData.job_type,
        category: formData.category,
        salary_range: formData.salary_range.trim() || undefined,
        description: formData.description.trim(),
        requirements,
        employer_id: 'emp-current',
        status: 'active',
        applicant_count: 0,
        created_at: new Date().toISOString(),
        tags: [formData.category, formData.job_type],
        logo:
          `https://api.dicebear.com/7.x/jdentification/svg?seed=${encodeURIComponent(formData.company_name || 'company')}&radius=50&backgroundColor=b6e3f4,c0aede,d1d4e9`,
      };

      onJobCreated(newJob);
      setLoading(false);
      onClose();
    } catch (err) {
      setLoading(false);
      console.error('Job posting failed:', err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/70 backdrop-blur-sm animate-fadeIn">
      <div className="bg-surface-container-lowest w-full max-w-2xl rounded-2xl shadow-[0_24px_50px_-12px_rgba(20,48,34,0.3)] border border-surface-container-high overflow-hidden max-h-[90vh] flex flex-col">
        
        {/* Header */}
        <div className="bg-primary-container p-6 text-on-primary flex items-center justify-between shrink-0">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/20 text-secondary-container text-xs font-bold uppercase tracking-wider mb-1">
              <span className="material-symbols-outlined text-sm">business_center</span> Recruiter Job Publishing
            </div>
            <h2 className="font-headline-md text-xl font-bold text-on-primary">Publish New Job Circular</h2>
            <p className="text-on-primary-container text-xs mt-0.5">Aligned with FastAPI <code>JobCreate</code> schema</p>
          </div>
          <button 
            onClick={onClose}
            className="text-on-primary-container hover:text-on-primary p-1.5 rounded-full hover:bg-surface-container-lowest/10 transition-colors"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Job Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Lead Core Infrastructure Architect"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.title ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'} ${errors.title ? 'mb-2' : 'mb-0'}`}
              />
              {errors.title && (
                <p className="mb-3 text-[10px] text-rose-600 font-bold transition-all duration-200">{errors.title}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Company Name *
              </label>
              <input
                type="text"
                required
                value={formData.company_name}
                onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.company_name ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'} ${errors.company_name ? 'mb-2' : 'mb-0'}`}
              />
              {errors.company_name && (
                <p className="mb-3 text-[10px] text-rose-600 font-bold transition-all duration-200">{errors.company_name}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Discipline / Category *
              </label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-surface-container-high text-sm bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
              >
                <option value="Engineering & Tech">Engineering & Tech</option>
                <option value="UI/UX Design">UI/UX Design</option>
                <option value="Product Management">Product Management</option>
                <option value="Data Science & AI">Data Science & AI</option>
                <option value="Cybersecurity & Infra">Cybersecurity & Infra</option>
                <option value="Marketing & Growth">Marketing & Growth</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Job Type *
              </label>
              <select
                value={formData.job_type}
                onChange={(e) => setFormData({ ...formData, job_type: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-surface-container-high text-sm bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
              >
                <option value="Full-Time">Full-Time</option>
                <option value="Remote">Remote</option>
                <option value="Contract">Contract</option>
                <option value="Part-Time">Part-Time</option>
                <option value="Internship">Internship</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Location *
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.location ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'}`}
              />
              {errors.location && (
                <p className="mt-1 text-[10px] text-rose-600 font-bold">{errors.location}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
              Transparent Salary Range (Upfront Transparency Guarantee)
            </label>
            <input
              type="text"
              placeholder="e.g. $190,000 - $240,000 + 0.2% Equity"
              value={formData.salary_range}
              onChange={(e) => setFormData({ ...formData, salary_range: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-surface-container-high text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
              Role Overview & Mission *
            </label>
            <textarea
              rows={3}
              placeholder="Describe the high-impact challenges, team structure, and strategic deliverables..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.description ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'}`}
            />
            {errors.description && (
              <p className="mt-1 text-[10px] text-rose-600 font-bold">{errors.description}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
              Core Requirements (One per line) *
            </label>
            <textarea
              rows={4}
              placeholder="e.g. Production experience with Go, Rust, or TypeScript\nDeep understanding of distributed consensus & caching\nTrack record of shipping mission-critical systems"
              value={formData.requirements}
              onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
              className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none font-mono text-xs ${errors.requirements ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'}`}
            />
            {errors.requirements && (
              <p className="mt-1 text-[10px] text-rose-600 font-bold">{errors.requirements}</p>
            )}
          </div>

          {/* Footer CTAs */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-container-high">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full font-label-md text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-md text-xs font-bold transition-all shadow-[0_4px_16px_rgba(204,242,26,0.35)]"
            >
              {loading ? (
                <>
                  <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
                  <span>Posting Circular...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-base">check_circle</span>
                  <span>Publish Job Circular</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
