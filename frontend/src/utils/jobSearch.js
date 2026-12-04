// Shared search contract for the landing hero and the Explore page. Keeping
// one definition means a search started on the landing page arrives on
// Explore with exactly the same filters, sorting and page.

export const DEFAULT_JOB_SEARCH = {
  q: '',
  location: 'all',
  category: 'all',
  job_type: 'all',
  work_arrangement: 'all',
  seniority: 'all',
  skills: '',
  experience_years: '',
  salary_min: '',
  sort: 'newest',
  page: 1,
  page_size: 12,
};

export const EMPTY_PAGINATION = {
  page: 1,
  page_size: 12,
  total: 0,
  total_pages: 0,
  has_next: false,
  has_previous: false,
};

export const LOCATION_OPTIONS = [
  { value: 'all', label: 'Any Location (Global / Remote)' },
  { value: 'remote', label: 'Remote Only' },
  { value: 'San Francisco', label: 'San Francisco' },
  { value: 'New York', label: 'New York' },
  { value: 'Seattle', label: 'Seattle' },
];

export const CATEGORY_OPTIONS = [
  { value: 'all', label: 'All Disciplines' },
  { value: 'Engineering & Tech', label: 'Engineering & Tech' },
  { value: 'UI/UX Design', label: 'UI/UX Design' },
  { value: 'Product Management', label: 'Product Management' },
  { value: 'Data Science & AI', label: 'Data Science & AI' },
  { value: 'Cybersecurity & Infra', label: 'Cybersecurity & Infra' },
  { value: 'Marketing & Growth', label: 'Marketing & Growth' },
];

export const JOB_TYPE_OPTIONS = [
  { value: 'all', label: 'All Types' },
  { value: 'Full-Time', label: 'Full-Time' },
  { value: 'Part-Time', label: 'Part-Time' },
  { value: 'Contract', label: 'Contract' },
  { value: 'Internship', label: 'Internship' },
  { value: 'Temporary', label: 'Temporary' },
  { value: 'Remote', label: 'Remote' },
];

export const WORK_ARRANGEMENT_OPTIONS = [
  { value: 'all', label: 'Any Arrangement' },
  { value: 'On-site', label: 'On-site' },
  { value: 'Hybrid', label: 'Hybrid' },
  { value: 'Remote', label: 'Remote' },
];

export const SENIORITY_OPTIONS = [
  { value: 'all', label: 'All Levels' },
  { value: 'Intern', label: 'Intern' },
  { value: 'Entry level', label: 'Entry level' },
  { value: 'Mid level', label: 'Mid level' },
  { value: 'Senior', label: 'Senior' },
  { value: 'Lead', label: 'Lead' },
  { value: 'Principal', label: 'Principal' },
  { value: 'Executive', label: 'Executive' },
];

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'salary_desc', label: 'Highest compensation' },
  { value: 'salary_asc', label: 'Lowest compensation' },
  { value: 'relevance', label: 'Relevance' },
];

export const SALARY_OPTIONS = [
  { value: '', label: 'All Ranges' },
  { value: '500000', label: '₹5L+ / yr' },
  { value: '1000000', label: '₹10L+ / yr' },
  { value: '2000000', label: '₹20L+ / yr' },
];

export const hasActiveFilters = (criteria = {}) =>
  Object.entries(DEFAULT_JOB_SEARCH).some(
    ([key, fallback]) =>
      !['page', 'page_size', 'sort'].includes(key) &&
      String(criteria[key] ?? '') !== String(fallback),
  );

export function buildJobSearchParams(criteria = {}) {
  const merged = { ...DEFAULT_JOB_SEARCH, ...criteria };
  const params = {
    page: Number(merged.page) || 1,
    page_size: Number(merged.page_size) || DEFAULT_JOB_SEARCH.page_size,
    sort: merged.sort || 'newest',
  };

  if (String(merged.q || '').trim()) params.q = String(merged.q).trim();
  if (merged.location && merged.location !== 'all') {
    params.location = merged.location === 'remote' ? 'Remote' : merged.location;
  }
  if (merged.category && merged.category !== 'all') params.category = [merged.category];
  if (merged.job_type && merged.job_type !== 'all') params.job_type = [merged.job_type];
  if (merged.work_arrangement && merged.work_arrangement !== 'all') {
    params.work_arrangement = [merged.work_arrangement];
  }
  if (merged.seniority && merged.seniority !== 'all') params.seniority = [merged.seniority];
  if (String(merged.skills || '').trim()) {
    params.skills = String(merged.skills)
      .split(/[,\n]/)
      .map((skill) => skill.trim())
      .filter(Boolean);
  }
  if (merged.experience_years !== '' && merged.experience_years !== null) {
    params.experience_years = Number(merged.experience_years);
  }
  if (merged.salary_min !== '' && Number(merged.salary_min) > 0) {
    params.salary_min = Number(merged.salary_min);
  }
  return params;
}
