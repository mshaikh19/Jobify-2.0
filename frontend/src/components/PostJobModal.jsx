import React, { useEffect, useState } from 'react';
import CustomSelect from './CustomSelect';
import { jobsAPI } from '../services/api';
import {
  CATEGORY_OPTIONS,
  JOB_TYPE_OPTIONS,
  SENIORITY_OPTIONS,
  WORK_ARRANGEMENT_OPTIONS,
} from '../utils/jobSearch';

const INTERVIEW_TYPE_OPTIONS = [
  { value: 'screen', label: 'Recruiter screen' },
  { value: 'phone', label: 'Phone screen' },
  { value: 'technical', label: 'Technical' },
  { value: 'behavioral', label: 'Behavioral' },
  { value: 'panel', label: 'Panel' },
  { value: 'take_home', label: 'Take-home' },
  { value: 'offer', label: 'Offer' },
];

const QUESTION_TYPE_OPTIONS = [
  { value: 'text', label: 'Free text' },
  { value: 'yes_no', label: 'Yes / No' },
  { value: 'number', label: 'Number' },
  { value: 'single_choice', label: 'Single choice' },
];

const SALARY_PERIOD_OPTIONS = [
  { value: 'annual', label: 'Annual' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'hourly', label: 'Hourly' },
];

const EMPTY_STAGE = { name: '', type: 'technical', duration_minutes: 30, description: '' };
const EMPTY_QUESTION = {
  question: '',
  type: 'text',
  required: true,
  options: '',
  knockout_answer: '',
};
const EMPTY_MEMBER = { name: '', email: '', role: 'Hiring manager' };

const INITIAL_FORM = {
  title: '',
  company_name: '',
  location: '',
  job_type: 'Full-Time',
  work_arrangement: 'Hybrid',
  seniority: 'Mid level',
  min_experience_years: '',
  max_experience_years: '',
  salary_currency: 'INR',
  salary_period: 'annual',
  salary_min: '',
  salary_max: '',
  salary_range: '',
  category: 'Engineering & Tech',
  description: '',
  requirements: '',
  must_have_skills: '',
  nice_to_have_skills: '',
  application_deadline: '',
  interview_stages: [{ ...EMPTY_STAGE, name: 'Recruiter screen', type: 'screen' }],
  screening_questions: [],
  hiring_team: [],
};

const splitList = (value, separators = /[\n,]/) =>
  String(value || '')
    .split(separators)
    .map((item) => item.trim())
    .filter(Boolean);

const numberOrNull = (value) => {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const errorText = (err) => {
  const detail = err?.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg || JSON.stringify(item)).join('; ');
  }
  return detail || err?.message || 'Unable to save the requisition.';
};

function SectionTitle({ icon, title, subtitle }) {
  return (
    <div className="flex items-start gap-3 mb-4">
      <span className="material-symbols-outlined text-primary text-xl mt-0.5">{icon}</span>
      <div>
        <h3 className="text-sm font-bold text-primary">{title}</h3>
        <p className="text-[11px] text-on-surface-variant">{subtitle}</p>
      </div>
    </div>
  );
}

export default function PostJobModal({ isOpen, onClose, onJobCreated, user }) {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    jobsAPI
      .templates()
      .then((res) => setTemplates(res.data || []))
      .catch(() => setTemplates([]));
  }, [isOpen]);

  if (!isOpen) return null;

  const setField = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }));

  const setArrayItem = (key, index, value) => {
    setFormData((prev) => ({
      ...prev,
      [key]: prev[key].map((item, i) => (i === index ? { ...item, ...value } : item)),
    }));
  };

  const removeArrayItem = (key, index) => {
    setFormData((prev) => ({ ...prev, [key]: prev[key].filter((_, i) => i !== index) }));
  };

  const deleteTemplate = async (templateId, event) => {
    event.preventDefault();
    event.stopPropagation();
    try {
      await jobsAPI.deleteTemplate(templateId);
      setTemplates((prev) => prev.filter((item) => item.id !== templateId));
      if (selectedTemplate === templateId) setSelectedTemplate('');
    } catch (err) {
      setErrors({ submit: errorText(err) });
    }
  };

  const applyTemplate = (templateId) => {
    setSelectedTemplate(templateId);
    const template = templates.find((item) => item.id === templateId);
    if (!template) {
      setFormData((prev) => ({ ...INITIAL_FORM, company_name: prev.company_name }));
      return;
    }
    setFormData((prev) => ({
      ...prev,
      title: template.default_title || prev.title,
      category: template.category || prev.category,
      job_type: template.job_type || prev.job_type,
      work_arrangement: template.work_arrangement || prev.work_arrangement,
      seniority: template.seniority || prev.seniority,
      min_experience_years: template.min_experience_years ?? prev.min_experience_years,
      max_experience_years: template.max_experience_years ?? prev.max_experience_years,
      must_have_skills: (template.must_have_skills || []).join(', '),
      nice_to_have_skills: (template.nice_to_have_skills || []).join(', '),
      requirements: (template.requirements || []).join('\n'),
      interview_stages: (template.interview_stages || []).map((stage, index) => ({
        name: stage.name,
        type: stage.type,
        order: index,
        duration_minutes: stage.duration_minutes ?? 30,
        description: stage.description || '',
      })),
      screening_questions: (template.screening_questions || []).map((question) => ({
        question: question.question,
        type: question.type,
        required: question.required,
        options: (question.options || []).join(', '),
        knockout_answer: question.knockout_answer || '',
      })),
    }));
  };

  const validate = (mode) => {
    const nextErrors = {};
    if (!formData.title || formData.title.trim().length < 3) {
      nextErrors.title = 'Job title must be at least 3 characters.';
    }
    if (!formData.location || !formData.location.trim()) {
      nextErrors.location = 'Location is required.';
    }
    if (!formData.company_name && !user?.company_name) {
      nextErrors.company_name = 'Company name is required.';
    }
    if (mode === 'published') {
      if (!formData.description || formData.description.trim().length < 10) {
        nextErrors.description = 'Describe the role in at least 10 characters before publishing.';
      }
      if (splitList(formData.requirements).length === 0) {
        nextErrors.requirements = 'Add at least one core requirement before publishing.';
      }
    }
    const min = numberOrNull(formData.salary_min);
    const max = numberOrNull(formData.salary_max);
    if (min !== null && max !== null && min > max) {
      nextErrors.salary_max = 'Maximum salary cannot be lower than minimum salary.';
    }
    const minExp = numberOrNull(formData.min_experience_years);
    const maxExp = numberOrNull(formData.max_experience_years);
    if (minExp !== null && maxExp !== null && minExp > maxExp) {
      nextErrors.max_experience_years = 'Maximum experience cannot be lower than minimum.';
    }
    if (formData.screening_questions.some((q) => !q.question || q.question.trim().length < 3)) {
      nextErrors.screening_questions = 'Every screening question needs at least 3 characters.';
    }
    if (
      formData.interview_stages.some(
        (stage) => stage.duration_minutes !== '' && Number(stage.duration_minutes) < 5,
      )
    ) {
      nextErrors.interview_stages = 'Interview stages must be at least 5 minutes.';
    }
    return nextErrors;
  };

  const buildPayload = (mode) => ({
    title: formData.title.trim(),
    company_name: (formData.company_name || user?.company_name || '').trim() || undefined,
    location: formData.location.trim(),
    job_type: formData.job_type,
    work_arrangement: formData.work_arrangement,
    seniority: formData.seniority,
    min_experience_years: numberOrNull(formData.min_experience_years),
    max_experience_years: numberOrNull(formData.max_experience_years),
    salary_currency: formData.salary_currency,
    salary_period: formData.salary_period,
    salary_min: numberOrNull(formData.salary_min),
    salary_max: numberOrNull(formData.salary_max),
    salary_range: formData.salary_range.trim() || undefined,
    description:
      formData.description.trim() ||
      (mode === 'draft' ? 'Draft requisition - add the full role brief before publishing.' : ''),
    requirements: splitList(formData.requirements),
    must_have_skills: splitList(formData.must_have_skills),
    nice_to_have_skills: splitList(formData.nice_to_have_skills),
    category: formData.category,
    interview_stages: formData.interview_stages
      .filter((stage) => stage.name.trim())
      .map((stage, index) => ({
        name: stage.name.trim(),
        type: stage.type,
        order: index,
        duration_minutes: numberOrNull(stage.duration_minutes),
        description: stage.description?.trim() || undefined,
      })),
    screening_questions: formData.screening_questions
      .filter((question) => question.question.trim())
      .map((question) => ({
        question: question.question.trim(),
        type: question.type,
        required: Boolean(question.required),
        options: splitList(question.options, ','),
        knockout_answer: question.knockout_answer?.trim() || undefined,
      })),
    hiring_team: formData.hiring_team
      .filter((member) => member.name.trim())
      .map((member) => ({
        name: member.name.trim(),
        email: member.email?.trim() || undefined,
        role: member.role?.trim() || 'Hiring manager',
      })),
    application_deadline: formData.application_deadline
      ? new Date(formData.application_deadline).toISOString()
      : undefined,
    status: mode,
  });

  const handleSubmit = async (event, mode) => {
    event.preventDefault();
    const validationErrors = validate(mode);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await onJobCreated(buildPayload(mode));
      setFormData(INITIAL_FORM);
      setSelectedTemplate('');
      onClose();
    } catch (err) {
      setErrors({ submit: errorText(err) });
    } finally {
      setLoading(false);
    }
  };

  const inputClass = (error) =>
    `w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${
      error ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'
    }`;

  const fieldError = (key) =>
    errors[key] ? <p className="mt-1 text-[10px] font-bold text-rose-600">{errors[key]}</p> : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/70 backdrop-blur-sm animate-fadeIn">
      <div className="bg-surface-container-lowest w-full max-w-4xl rounded-2xl shadow-[0_24px_50px_-12px_rgba(20,48,34,0.3)] border border-surface-container-high overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-primary-container p-6 text-on-primary flex items-center justify-between shrink-0">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/20 text-secondary-container text-xs font-bold uppercase tracking-wider mb-1">
              <span className="material-symbols-outlined text-sm">business_center</span> Structured Requisition
            </div>
            <h2 className="font-headline-md text-xl font-bold text-on-primary">Create a Job Requisition</h2>
            <p className="text-on-primary-container text-xs mt-0.5">
              Skills power matching · questions power screening · stages power your ATS pipeline
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-on-primary-container hover:text-on-primary p-1.5 rounded-full hover:bg-surface-container-lowest/10 transition-colors"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        <form
          className="p-6 overflow-y-auto space-y-7"
          onSubmit={(event) => handleSubmit(event, 'published')}
        >
          {errors.submit && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl p-3">
              {errors.submit}
            </div>
          )}

          {/* Template quick-start */}
          <section className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-high">
            <SectionTitle
              icon="content_copy"
              title="Start from a template"
              subtitle="Pre-load skills, screening questions and an interview loop used by your team."
            />
            <CustomSelect
              value={selectedTemplate}
              onChange={applyTemplate}
              placeholder="Blank requisition"
              options={[
                { value: '', label: 'Blank requisition' },
                ...templates.map((template) => ({
                  value: template.id,
                  label: `${template.name}${template.is_custom ? ' (custom)' : ''}`,
                })),
              ]}
            />
            {templates.some((template) => template.is_custom) && (
              <div className="flex flex-wrap gap-2 mt-2">
                {templates.filter((template) => template.is_custom).map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    onClick={(event) => deleteTemplate(template.id, event)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-surface-container-high text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                  >
                    <span className="material-symbols-outlined text-sm">delete</span>
                    Delete “{template.name}”
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* 1. Role basics */}
          <section>
            <SectionTitle
              icon="badge"
              title="Role basics"
              subtitle="Employment type, work arrangement and seniority feed candidate filters and matching."
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Job Title *</label>
                <input type="text" value={formData.title} onChange={(e) => setField('title', e.target.value)} className={inputClass(errors.title)} placeholder="e.g. Senior Backend Engineer" />
                {fieldError('title')}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Company *</label>
                <input type="text" value={formData.company_name || user?.company_name || ''} onChange={(e) => setField('company_name', e.target.value)} className={inputClass(errors.company_name)} placeholder="Your organisation" />
                {fieldError('company_name')}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Location *</label>
                <input type="text" value={formData.location} onChange={(e) => setField('location', e.target.value)} className={inputClass(errors.location)} placeholder="Hybrid — New York, NY" />
                {fieldError('location')}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Discipline</label>
                <CustomSelect value={formData.category} onChange={(v) => setField('category', v)} options={CATEGORY_OPTIONS.filter((o) => o.value !== 'all')} />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Employment type</label>
                <CustomSelect value={formData.job_type} onChange={(v) => setField('job_type', v)} options={JOB_TYPE_OPTIONS.filter((o) => o.value !== 'all')} />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Work arrangement</label>
                <CustomSelect value={formData.work_arrangement} onChange={(v) => setField('work_arrangement', v)} options={WORK_ARRANGEMENT_OPTIONS.filter((o) => o.value !== 'all')} />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Seniority</label>
                <CustomSelect value={formData.seniority} onChange={(v) => setField('seniority', v)} options={SENIORITY_OPTIONS.filter((o) => o.value !== 'all')} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Min years</label>
                  <input type="number" min="0" value={formData.min_experience_years} onChange={(e) => setField('min_experience_years', e.target.value)} className={inputClass(errors.max_experience_years)} />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Max years</label>
                  <input type="number" min="0" value={formData.max_experience_years} onChange={(e) => setField('max_experience_years', e.target.value)} className={inputClass(errors.max_experience_years)} />
                </div>
                {fieldError('max_experience_years')}
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Application deadline</label>
              <input type="date" value={formData.application_deadline} onChange={(e) => setField('application_deadline', e.target.value)} className={inputClass()} />
              <p className="text-[10px] text-on-surface-variant mt-1">Shown on the candidate-facing role brief; applications close automatically at this date.</p>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Role Overview & Mission</label>
              <textarea rows={3} value={formData.description} onChange={(e) => setField('description', e.target.value)} className={inputClass(errors.description)} placeholder="Describe the mission, team and expected impact..." />
              {fieldError('description')}
            </div>
          </section>

          {/* 2. Compensation */}
          <section>
            <SectionTitle
              icon="payments"
              title="Transparent compensation"
              subtitle="Structured values enable salary sorting; the displayed range is shown verbatim to candidates."
            />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Displayed range</label>
                <input type="text" value={formData.salary_range} onChange={(e) => setField('salary_range', e.target.value)} className={inputClass()} placeholder="₹18,00,000 - ₹24,00,000" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Currency</label>
                <input type="text" maxLength={3} value={formData.salary_currency} onChange={(e) => setField('salary_currency', e.target.value.toUpperCase())} className={inputClass()} />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Period</label>
                <CustomSelect value={formData.salary_period} onChange={(v) => setField('salary_period', v)} options={SALARY_PERIOD_OPTIONS} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Min value</label>
                  <input type="number" min="0" value={formData.salary_min} onChange={(e) => setField('salary_min', e.target.value)} className={inputClass()} />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Max value</label>
                  <input type="number" min="0" value={formData.salary_max} onChange={(e) => setField('salary_max', e.target.value)} className={inputClass(errors.salary_max)} />
                </div>
                {fieldError('salary_max')}
              </div>
            </div>
          </section>

          {/* 3. Skills */}
          <section>
            <SectionTitle
              icon="psychology"
              title="Skills & requirements"
              subtitle="Must-have skills carry the strongest weight in talent matching; nice-to-haves add a smaller boost."
            />
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Must-have skills (comma or new line)</label>
                <textarea rows={2} value={formData.must_have_skills} onChange={(e) => setField('must_have_skills', e.target.value)} className={inputClass()} placeholder="Python, FastAPI, SQL" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Nice-to-have skills</label>
                <textarea rows={2} value={formData.nice_to_have_skills} onChange={(e) => setField('nice_to_have_skills', e.target.value)} className={inputClass()} placeholder="AWS, Kubernetes" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Core requirements (one per line)</label>
                <textarea rows={3} value={formData.requirements} onChange={(e) => setField('requirements', e.target.value)} className={inputClass(errors.requirements)} placeholder="Ship and maintain production services&#10;Collaborate with product partners" />
                {fieldError('requirements')}
              </div>
            </div>
          </section>

          {/* 4. Screening */}
          <section>
            <SectionTitle
              icon="quiz"
              title="Screening questions"
              subtitle="Required questions and knockout answers are enforced when a candidate applies."
            />
            {formData.screening_questions.map((question, index) => (
              <div key={index} className="p-4 rounded-xl border border-surface-container-high bg-surface-container-low space-y-3 mb-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Question {index + 1}</span>
                  <button type="button" onClick={() => removeArrayItem('screening_questions', index)} className="text-rose-600 text-xs font-bold">Remove</button>
                </div>
                <input type="text" value={question.question} onChange={(e) => setArrayItem('screening_questions', index, { question: e.target.value })} className={inputClass()} placeholder="e.g. How many years of Python experience do you have?" />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <CustomSelect value={question.type} onChange={(v) => setArrayItem('screening_questions', index, { type: v })} options={QUESTION_TYPE_OPTIONS} />
                  <input type="text" value={question.options} onChange={(e) => setArrayItem('screening_questions', index, { options: e.target.value })} className={inputClass()} placeholder="Options, comma separated" />
                  <input type="text" value={question.knockout_answer} onChange={(e) => setArrayItem('screening_questions', index, { knockout_answer: e.target.value })} className={inputClass()} placeholder="Knockout answer (optional)" />
                </div>
                <label className="flex items-center gap-2 text-xs text-on-surface-variant">
                  <input type="checkbox" checked={question.required} onChange={(e) => setArrayItem('screening_questions', index, { required: e.target.checked })} />
                  Required for every applicant
                </label>
              </div>
            ))}
            {fieldError('screening_questions')}
            <button
              type="button"
              onClick={() => setFormData((prev) => ({ ...prev, screening_questions: [...prev.screening_questions, { ...EMPTY_QUESTION }] }))}
              className="px-4 py-2 rounded-full border border-surface-container-high text-xs font-bold text-primary hover:bg-surface-container transition-colors"
            >
              + Add screening question
            </button>
          </section>

          {/* 5. Interview pipeline */}
          <section>
            <SectionTitle
              icon="account_tree"
              title="Interview stages"
              subtitle="This sequence becomes the configured pipeline for applications to this requisition."
            />
            {formData.interview_stages.map((stage, index) => (
              <div key={index} className="grid grid-cols-1 md:grid-cols-4 gap-3 p-3 rounded-xl border border-surface-container-high bg-surface-container-low mb-2">
                <input type="text" value={stage.name} onChange={(e) => setArrayItem('interview_stages', index, { name: e.target.value })} className={inputClass()} placeholder="Stage name" />
                <CustomSelect value={stage.type} onChange={(v) => setArrayItem('interview_stages', index, { type: v })} options={INTERVIEW_TYPE_OPTIONS} />
                <input type="number" min="5" value={stage.duration_minutes} onChange={(e) => setArrayItem('interview_stages', index, { duration_minutes: e.target.value })} className={inputClass(errors.interview_stages)} placeholder="Minutes" />
                <button type="button" onClick={() => removeArrayItem('interview_stages', index)} className="text-rose-600 text-xs font-bold justify-self-end">Remove</button>
              </div>
            ))}
            {fieldError('interview_stages')}
            <button
              type="button"
              onClick={() => setFormData((prev) => ({ ...prev, interview_stages: [...prev.interview_stages, { ...EMPTY_STAGE }] }))}
              className="px-4 py-2 rounded-full border border-surface-container-high text-xs font-bold text-primary hover:bg-surface-container transition-colors"
            >
              + Add interview stage
            </button>
          </section>

          {/* 6. Hiring team */}
          <section>
            <SectionTitle
              icon="groups"
              title="Hiring team"
              subtitle="Assign the recruiters and interviewers accountable for this requisition."
            />
            {formData.hiring_team.map((member, index) => (
              <div key={index} className="grid grid-cols-1 md:grid-cols-4 gap-3 p-3 rounded-xl border border-surface-container-high bg-surface-container-low mb-2">
                <input type="text" value={member.name} onChange={(e) => setArrayItem('hiring_team', index, { name: e.target.value })} className={inputClass()} placeholder="Full name" />
                <input type="email" value={member.email} onChange={(e) => setArrayItem('hiring_team', index, { email: e.target.value })} className={inputClass()} placeholder="Email" />
                <input type="text" value={member.role} onChange={(e) => setArrayItem('hiring_team', index, { role: e.target.value })} className={inputClass()} placeholder="Role" />
                <button type="button" onClick={() => removeArrayItem('hiring_team', index)} className="text-rose-600 text-xs font-bold justify-self-end">Remove</button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setFormData((prev) => ({ ...prev, hiring_team: [...prev.hiring_team, { ...EMPTY_MEMBER }] }))}
              className="px-4 py-2 rounded-full border border-surface-container-high text-xs font-bold text-primary hover:bg-surface-container transition-colors"
            >
              + Add team member
            </button>
          </section>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-surface-container-high">
            <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-full text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors">
              Cancel
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={(event) => handleSubmit(event, 'draft')}
                className="px-5 py-2.5 rounded-full border border-surface-container-high text-xs font-bold text-primary hover:bg-surface-container transition-colors disabled:opacity-60"
              >
                Save as draft
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-secondary-container text-on-secondary-fixed text-xs font-bold transition-all shadow-[0_4px_16px_rgba(204,242,26,0.35)] disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-base">{loading ? 'progress_activity' : 'publish'}</span>
                {loading ? 'Saving...' : 'Publish requisition'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
