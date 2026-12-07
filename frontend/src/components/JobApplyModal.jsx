import React, { useEffect, useState } from 'react';
import { uploadsAPI, applicationsAPI, jobsAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import CustomSelect from './CustomSelect';

const formatDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

function applicationBlocker(job) {
  if (!job) return null;
  if (job.status === 'draft' || job.status === 'paused') {
    return 'This requisition is not currently accepting applications.';
  }
  if (job.status === 'closed') {
    return 'This requisition has been closed for applications.';
  }
  if (job.application_deadline && new Date(job.application_deadline).getTime() < Date.now()) {
    return `The application deadline (${formatDate(job.application_deadline)}) has passed.`;
  }
  return null;
}

export default function JobApplyModal({ job, isOpen, onClose, onApplySuccess }) {
  const { showError, showSuccess } = useToast();
  const [requisition, setRequisition] = useState(job);
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeName, setResumeName] = useState(null);
  const [coverNote, setCoverNote] = useState('');
  const [answers, setAnswers] = useState({});
  const [answerErrors, setAnswerErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [profileErrors, setProfileErrors] = useState([]);

  const storedUser = localStorage.getItem('jobify_user');
  const user = storedUser ? JSON.parse(storedUser) : null;

  // Always load the latest requisition: screening questions, deadlines and
  // lifecycle state may have changed since the job card was rendered.
  const jobId = job?.id;
  useEffect(() => {
    if (!isOpen || !jobId) return undefined;
    let cancelled = false;
    jobsAPI.get(jobId)
      .then((res) => { if (!cancelled && res.data) setRequisition(res.data); })
      .catch(() => { /* Keep the job card's data if the detail call fails. */ });
    return () => { cancelled = true; };
  }, [isOpen, jobId]);

  if (!isOpen || !job) return null;

  const questions = requisition?.screening_questions || [];
  const blocker = applicationBlocker(requisition);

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
    if (!user.resume_url && !resumeFile) {
      errors.push('No resume on file. Please upload a resume before applying.');
    }
    return errors;
  };

  const validateAnswers = () => {
    const errors = {};
    questions.forEach((question) => {
      const value = String(answers[question.id] ?? '').trim();
      if (question.required && !value) {
        errors[question.id] = 'This question is required.';
        return;
      }
      if (!value) return;
      if (question.type === 'number' && Number.isNaN(Number(value))) {
        errors[question.id] = 'Enter a number.';
        return;
      }
      if (question.type === 'single_choice' && (question.options || []).length && !(question.options || []).includes(value)) {
        errors[question.id] = 'Choose one of the provided options.';
      }
    });
    return errors;
  };

  const handleResumeChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setResumeFile(e.target.files[0]);
      setResumeName(e.target.files[0].name);
    }
  };

  const renderQuestionInput = (question) => {
    const value = answers[question.id] ?? '';
    const common = {
      value,
      onChange: (e) => setAnswers((prev) => ({ ...prev, [question.id]: e.target.value })),
      className: `w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 ${
        answerErrors[question.id] ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'
      }`,
    };
    if (question.type === 'single_choice') {
      return (
        <CustomSelect
          value={value}
          onChange={(next) => setAnswers((prev) => ({ ...prev, [question.id]: next }))}
          options={(question.options || []).map((option) => ({ value: option, label: option }))}
          placeholder="Select an option"
          bordered
          error={Boolean(answerErrors[question.id])}
        />
      );
    }
    if (question.type === 'yes_no') {
      return (
        <div className="flex gap-2">
          {['Yes', 'No'].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: option }))}
              className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors ${
                value === option
                  ? 'bg-primary text-secondary-container border-primary'
                  : 'bg-surface-container-lowest text-on-surface-variant border-surface-container-high'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      );
    }
    return <input type={question.type === 'number' ? 'number' : 'text'} placeholder="Your answer" {...common} />;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (blocker) {
      showError(blocker);
      return;
    }

    const profileIssues = validateProfile();
    if (profileIssues.length > 0) {
      setProfileErrors(profileIssues);
      return;
    }
    setProfileErrors([]);

    const questionIssues = validateAnswers();
    if (Object.keys(questionIssues).length > 0) {
      setAnswerErrors(questionIssues);
      return;
    }
    setAnswerErrors({});

    setSubmitting(true);
    try {
      let resumeUrl = user.resume_url || null;
      if (resumeFile) {
        const uploadRes = await uploadsAPI.uploadResume(resumeFile);
        resumeUrl = uploadRes.data.resume_url;
      }

      const appRes = await applicationsAPI.create({
        job_id: requisition.id,
        resume_url: resumeUrl,
        cover_letter: coverNote || '',
        screening_answers: questions.map((question) => ({
          question_id: question.id,
          answer: String(answers[question.id] ?? '').trim(),
        })),
      });

      const newApp = {
        ...appRes.data,
        job_id: requisition.id,
        job_title: requisition.title,
        company_name: requisition.company_name,
        cover_letter: coverNote || '',
        resume_url: resumeUrl,
        seeker_id: user.id,
        seeker_name: user.full_name,
        seeker_email: user.email,
        status: 'applied',
      };

      onApplySuccess?.(newApp);
      showSuccess(`Application successfully submitted to ${requisition.company_name}!`);
      onClose();
    } catch (err) {
      showError(err.response?.data?.detail || 'Application failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (error) => `w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high ${error ? 'border-rose-500' : ''}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/70 backdrop-blur-sm animate-fadeIn">
      <div className="bg-surface-container-lowest w-full max-w-xl rounded-2xl shadow-[0_24px_50px_-12px_rgba(20,48,34,0.3)] border border-surface-container-high overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-primary-container p-6 text-on-primary relative shrink-0">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-on-primary-container hover:text-on-primary p-1 rounded-full hover:bg-surface-container-lowest/10 transition-colors"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/20 text-secondary-container text-xs font-bold uppercase tracking-wider mb-2">
            <span className="material-symbols-outlined text-sm">account_tree</span> Application to configured pipeline
          </div>
          <h2 className="font-headline-md text-xl font-bold text-on-primary">{requisition?.title}</h2>
          <p className="text-on-primary-container text-sm mt-0.5">
            {requisition?.company_name} • {requisition?.location}
          </p>
          {requisition?.application_deadline && (
            <p className="text-on-primary-container text-xs mt-1">
              Apply by {formatDate(requisition.application_deadline)}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {blocker && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-amber-900 text-xs">
              <span className="material-symbols-outlined text-amber-700 text-base mr-2 align-middle">lock</span>
              <span className="font-bold">{blocker}</span>
            </div>
          )}

          {profileErrors.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-rose-800 text-xs animate-fadeIn">
              <span className="material-symbols-outlined text-rose-600 text-base mr-2">error</span>
              <span className="font-semibold block">Profile Incomplete — Cannot Apply</span>
              <ul className="mt-1.5 list-disc list-inside text-rose-700 space-y-1">
                {profileErrors.map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Applicant Name</label>
              <input type="text" disabled value={user ? user.full_name : 'Loading...'} className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface text-sm border border-surface-container-high cursor-not-allowed" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Verified Email</label>
              <input type="email" disabled value={user ? user.email : 'Loading...'} className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface text-sm border border-surface-container-high cursor-not-allowed" />
            </div>
          </div>

          {/* Screening questions from the requisition */}
          {questions.length > 0 && (
            <section className="space-y-3 p-4 rounded-2xl bg-surface-container-low border border-surface-container-high">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-lg">quiz</span>
                <div>
                  <h3 className="text-sm font-bold text-primary">Screening questions</h3>
                  <p className="text-[11px] text-on-surface-variant">
                    Your answers are evaluated against this requisition&apos;s minimum criteria.
                  </p>
                </div>
              </div>
              {questions.map((question, index) => (
                <div key={question.id || index}>
                  <label className="block text-xs font-semibold text-on-surface mb-1.5">
                    {index + 1}. {question.question} {question.required && <span className="text-rose-600">*</span>}
                  </label>
                  {renderQuestionInput(question)}
                  {answerErrors[question.id] && (
                    <p className="mt-1 text-[10px] font-bold text-rose-600">{answerErrors[question.id]}</p>
                  )}
                </div>
              ))}
            </section>
          )}

          {/* Resume */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Resume / CV</label>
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
                <span className="material-symbols-outlined text-sm">upload</span>
                <span>Choose File</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
              Note to Hiring Team <span className="text-on-surface-variant/70 font-normal">(Optional)</span>
            </label>
            <textarea
              rows={3}
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              placeholder="Highlight relevant work and why this role fits..."
              className={inputClass()}
            />
          </div>

          {/* Sourced claims only */}
          <div className="p-3.5 rounded-xl bg-surface-container-low space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-lg">payments</span>
                <span className="text-xs font-semibold text-on-surface">Compensation (employer-provided)</span>
              </div>
              <span className="text-xs font-bold text-primary">
                {requisition?.salary_display || requisition?.salary_range || 'Not disclosed'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-lg">distance</span>
                <span className="text-xs font-semibold text-on-surface">Location</span>
              </div>
              <span className="text-xs text-on-surface-variant text-right">
                {requisition?.location} · {requisition?.location_source || 'Employer-provided'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-lg">verified</span>
                <span className="text-xs font-semibold text-on-surface">Company verification</span>
              </div>
              <span className="text-xs font-bold text-on-surface-variant">
                {requisition?.company_verified ? 'Confirmed' : 'Not confirmed'}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-full text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={Boolean(blocker) || submitting || profileErrors.length > 0}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed text-xs font-bold transition-all shadow-[0_4px_16px_rgba(204,242,26,0.35)] disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
                  <span>Processing Application...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-base">send</span>
                  <span>Confirm &amp; Send Application</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
