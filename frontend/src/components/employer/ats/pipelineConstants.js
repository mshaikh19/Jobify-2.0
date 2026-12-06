export const DEFAULT_COLUMNS = [
  { key: 'applied', name: 'Applied', order: 0, is_terminal: false, sla_hours: 48 },
  { key: 'reviewed', name: 'Under Review', order: 1, is_terminal: false, sla_hours: 72 },
  { key: 'interviewing', name: 'Interview Loops', order: 2, is_terminal: false, sla_hours: 120 },
  { key: 'accepted', name: 'Offer Extended', order: 3, is_terminal: true, sla_hours: null },
  { key: 'rejected', name: 'Archived', order: 4, is_terminal: true, sla_hours: null },
];

export const STATUS_OPTIONS = [
  { value: 'applied', label: 'Applied' },
  { value: 'reviewed', label: 'Under Review' },
  { value: 'interviewing', label: 'Interview Loop' },
  { value: 'accepted', label: 'Offer Extended' },
  { value: 'rejected', label: 'Archived' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

export const ALLOWED_NEXT = {
  applied: ['applied', 'reviewed', 'rejected'],
  reviewed: ['reviewed', 'interviewing', 'rejected'],
  interviewing: ['interviewing', 'accepted', 'rejected'],
  accepted: ['accepted'],
  rejected: ['rejected'],
  withdrawn: ['withdrawn'],
};

export const STATUS_LABELS = {
  applied: 'Applied',
  reviewed: 'Under Review',
  interviewing: 'Interview Loop',
  accepted: 'Offer Extended',
  rejected: 'Archived',
  withdrawn: 'Withdrawn',
};

export function optionsForStatus(status) {
  const allowed = ALLOWED_NEXT[status] || [status];
  return STATUS_OPTIONS.filter((option) => allowed.includes(option.value));
}

export function formatWhen(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

export function answerText(answer) {
  return typeof answer === 'string' ? answer : answer?.answer ?? '';
}

export function screeningQuestionFor(job, questionId) {
  return (job?.screening_questions || []).find(question => question.id === questionId);
}