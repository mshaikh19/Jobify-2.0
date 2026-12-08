import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import CustomSelect from './CustomSelect';
import SkillSelector from './SkillSelector';
import api, { jobsAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import LocationSelector from '../components/LocationSelector';
import LocationAutocomplete from '../components/LocationAutocomplete';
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
  { value: 'managerial', label: 'Hiring Manager' },
  { value: 'panel', label: 'Panel' },
  { value: 'take_home', label: 'Take-home' },
  { value: 'final', label: 'Final Review' },
  { value: 'offer', label: 'Offer' },
];

const WORK_MODE_OPTIONS = [
  { value: 'onsite', label: 'On-site', desc: 'Office-based', icon: 'business' },
  { value: 'remote', label: 'Remote', desc: 'Work from anywhere', icon: 'home' },
  { value: 'hybrid', label: 'Hybrid', desc: 'Office + remote', icon: 'schedule' },
];

const WORK_SCHEDULE_OPTIONS = [
  { value: 'regular', label: 'Regular / Fixed' },
  { value: 'flexible', label: 'Flexible' },
  { value: 'shift', label: 'Shift-Based' },
  { value: 'rotational', label: 'Rotational' },
  { value: 'weekend', label: 'Weekend-Based' },
];

const WORK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const TIMEZONE_OPTIONS = [
  { value: '', label: 'Select timezone' },
  { value: 'UTC', label: 'UTC (GMT)' },
  { value: 'EST', label: 'Eastern Time (EST/EDT)' },
  { value: 'CST', label: 'Central Time (CST/CDT)' },
  { value: 'MST', label: 'Mountain Time (MST/MDT)' },
  { value: 'PST', label: 'Pacific Time (PST/PDT)' },
  { value: 'GMT', label: 'GMT (London)' },
  { value: 'CET', label: 'Central European Time (CET/CEST)' },
  { value: 'IST', label: 'India Standard Time (IST)' },
  { value: 'JST', label: 'Japan Standard Time (JST)' },
  { value: 'AEST', label: 'Australian Eastern Time (AEST/AEDT)' },
];

const TRAVEL_REQUIREMENTS_OPTIONS = [
  { value: 'none', label: 'No travel required' },
  { value: 'occasional', label: 'Occasional travel' },
  { value: 'frequent', label: 'Frequent travel' },
  { value: 'relocation', label: 'Relocation required' },
];

const INTERVIEW_PIPELINE_TRENDS = {
  'Software Development': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Technical Screen', type: 'technical', duration_minutes: 60 },
    { name: 'System Design', type: 'technical', duration_minutes: 90 },
    { name: 'Team Panel', type: 'panel', duration_minutes: 60 },
    { name: 'Offer Conversation', type: 'offer', duration_minutes: 30 },
  ],
  'Frontend Developer': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Frontend Technical', type: 'technical', duration_minutes: 60 },
    { name: 'UI Implementation Exercise', type: 'take_home', duration_minutes: 120 },
    { name: 'Team Panel', type: 'panel', duration_minutes: 60 },
    { name: 'Offer Conversation', type: 'offer', duration_minutes: 30 },
  ],
  'Backend Developer': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Backend Technical', type: 'technical', duration_minutes: 60 },
    { name: 'System Design', type: 'technical', duration_minutes: 90 },
    { name: 'Team Panel', type: 'panel', duration_minutes: 60 },
    { name: 'Offer Conversation', type: 'offer', duration_minutes: 30 },
  ],
  'Full-Stack Developer': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Full Stack Technical', type: 'technical', duration_minutes: 90 },
    { name: 'Architecture Discussion', type: 'technical', duration_minutes: 60 },
    { name: 'Team Panel', type: 'panel', duration_minutes: 60 },
    { name: 'Offer Conversation', type: 'offer', duration_minutes: 30 },
  ],
  'Data Science & Analytics': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'ML Technical', type: 'technical', duration_minutes: 60 },
    { name: 'Case Study Presentation', type: 'panel', duration_minutes: 60 },
    { name: 'Stakeholder Panel', type: 'panel', duration_minutes: 60 },
    { name: 'Offer Conversation', type: 'offer', duration_minutes: 30 },
  ],
  'Data Analyst': [
    { name: 'HR Screen', type: 'screen', duration_minutes: 30 },
    { name: 'SQL Assessment', type: 'technical', duration_minutes: 60 },
    { name: 'Case Presentation', type: 'panel', duration_minutes: 60 },
  ],
  'Data Scientist': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'ML Technical', type: 'technical', duration_minutes: 60 },
    { name: 'Case Study Presentation', type: 'panel', duration_minutes: 60 },
    { name: 'Stakeholder Panel', type: 'panel', duration_minutes: 60 },
    { name: 'Offer Conversation', type: 'offer', duration_minutes: 30 },
  ],
  'Data Engineer': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Data Engineering Technical', type: 'technical', duration_minutes: 60 },
    { name: 'Pipeline Design Exercise', type: 'technical', duration_minutes: 90 },
    { name: 'Team Panel', type: 'panel', duration_minutes: 60 },
  ],
  'ML Engineer': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'ML Systems Technical', type: 'technical', duration_minutes: 60 },
    { name: 'MLOps Design', type: 'technical', duration_minutes: 90 },
    { name: 'Team Panel', type: 'panel', duration_minutes: 60 },
  ],
  'Product Management': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Product Sense', type: 'behavioral', duration_minutes: 60 },
    { name: 'Stakeholder Panel', type: 'panel', duration_minutes: 90 },
  ],
  'Design & Creative': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Portfolio Review', type: 'technical', duration_minutes: 60 },
    { name: 'Design Exercise', type: 'take_home', duration_minutes: 120 },
    { name: 'Cross-functional Panel', type: 'panel', duration_minutes: 60 },
  ],
  'Engineering': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Technical Assessment', type: 'technical', duration_minutes: 60 },
    { name: 'Architecture Discussion', type: 'technical', duration_minutes: 60 },
    { name: 'Team Panel', type: 'panel', duration_minutes: 60 },
  ],
  'Business & Management': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Behavioral Interview', type: 'behavioral', duration_minutes: 60 },
    { name: 'Stakeholder Panel', type: 'panel', duration_minutes: 60 },
  ],
  'Sales': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Demo Presentation', type: 'technical', duration_minutes: 60 },
    { name: 'Technical Q&A', type: 'technical', duration_minutes: 60 },
    { name: 'Sales Leadership Panel', type: 'panel', duration_minutes: 60 },
  ],
  'Engineering Management': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Leadership Behavioral', type: 'behavioral', duration_minutes: 60 },
    { name: 'Technical Leadership', type: 'technical', duration_minutes: 60 },
    { name: 'Executive Panel', type: 'panel', duration_minutes: 90 },
  ],
  'Internship': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Coding Interview', type: 'technical', duration_minutes: 60 },
    { name: 'Behavioral + Team Fit', type: 'behavioral', duration_minutes: 30 },
  ],
  'Other': [
    { name: 'Recruiter Screen', type: 'screen', duration_minutes: 30 },
    { name: 'Technical Interview', type: 'technical', duration_minutes: 60 },
    { name: 'Team Panel', type: 'panel', duration_minutes: 60 },
  ],
};

const HIRING_REASON_OPTIONS = [
  { value: 'new_position', label: 'New Position' },
  { value: 'replacement', label: 'Replacement' },
  { value: 'business_expansion', label: 'Business Expansion' },
  { value: 'project_requirement', label: 'Project Requirement' },
  { value: 'seasonal_hiring', label: 'Seasonal Hiring' },
  { value: 'other', label: 'Other' },
];

const SKILLS_BY_JOB_CATEGORY = {
  'Software Development': {
    required: ['JavaScript', 'TypeScript', 'React', 'Node.js', 'Git', 'REST APIs', 'SQL', 'Testing', 'Problem Solving'],
    preferred: ['Next.js', 'GraphQL', 'Docker', 'Kubernetes', 'AWS', 'CI/CD', 'System Design', 'Webpack', 'Vite', 'Jest', 'Cypress', 'Redux', 'Zustand', 'Tailwind CSS'],
  },
  'Data Science & Analytics': {
    required: ['Python', 'SQL', 'Pandas', 'Statistics', 'Machine Learning', 'Data Visualization', 'Jupyter', 'Scikit-learn'],
    preferred: ['TensorFlow', 'PyTorch', 'MLflow', 'Airflow', 'Spark', 'Kubeflow', 'Feature Stores', 'MLOps', 'Deep Learning', 'BigQuery', 'Snowflake', 'dbt', 'Tableau', 'Power BI'],
  },
  'IT & Networking': {
    required: ['Linux', 'Networking', 'AWS', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'Python', 'Monitoring', 'Security'],
    preferred: ['GCP', 'Azure', 'Helm', 'ArgoCD', 'Prometheus', 'Grafana', 'Istio', 'Ansible', 'Go', 'Service Mesh', 'Serverless'],
  },
  'Design & Creative': {
    required: ['Figma', 'User Research', 'Prototyping', 'Design Systems', 'Wireframing', 'Usability Testing', 'Interaction Design', 'Design Thinking'],
    preferred: ['HTML/CSS', 'React', 'Framer', 'Principle', 'After Effects', 'Accessibility', 'Design Ops', 'Storytelling', 'Motion Design', 'Illustration', 'Brand Design'],
  },
  'Business & Management': {
    required: ['Product Strategy', 'Roadmapping', 'Stakeholder Management', 'Analytics', 'Agile', 'Prioritization', 'Metrics', 'User Research'],
    preferred: ['A/B Testing', 'SQL', 'Figma', 'Jira', 'Competitive Analysis', 'Pricing Strategy', 'Go-to-Market', 'OKRs', 'Budgeting', 'Organizational Design'],
  },
  'Marketing': {
    required: ['Digital Marketing', 'Content Strategy', 'SEO', 'Analytics', 'Social Media', 'Email Marketing', 'Campaign Management', 'Brand Management'],
    preferred: ['SQL', 'Python', 'A/B Testing', 'Marketing Automation', 'HubSpot', 'Google Ads', 'Meta Ads', 'Attribution Modeling', 'CRO', 'Copywriting'],
  },
  'Finance': {
    required: ['Financial Modeling', 'Excel', 'Accounting', 'Forecasting', 'Budgeting', 'Financial Analysis', 'Risk Management', 'Compliance'],
    preferred: ['Python', 'SQL', 'Tableau', 'Power BI', 'Bloomberg', 'FactSet', 'VBA', 'Power Query', 'Financial Engineering', 'Quantitative Finance'],
  },
  'Human Resources': {
    required: ['Recruiting', 'Employee Relations', 'HRIS', 'Performance Management', 'Compliance', 'Benefits Administration', 'Onboarding', 'Policy Development'],
    preferred: ['Workday', 'BambooHR', 'Greenhouse', 'Lever', 'DEI', 'Org Design', 'Compensation Planning', 'Labor Law', 'Change Management', 'People Analytics'],
  },
  'Sales': {
    required: ['Sales Process', 'CRM', 'Pipeline Management', 'Negotiation', 'Prospecting', 'Discovery', 'Closing', 'Forecasting'],
    preferred: ['Salesforce', 'HubSpot', 'Outreach', 'Gong', 'Sales Methodologies', 'MEDDIC', 'Challenger Sale', 'Account Planning', 'Territory Management'],
  },
  'Customer Service': {
    required: ['Customer Support', 'Ticketing Systems', 'Communication', 'Problem Solving', 'Empathy', 'De-escalation', 'Knowledge Base', 'SLA Management'],
    preferred: ['Zendesk', 'Intercom', 'Salesforce Service Cloud', 'Live Chat', 'Phone Support', 'Quality Assurance', 'Training', 'Process Improvement'],
  },
  'Engineering': {
    required: ['Mechanical Design', 'CAD', 'Simulation', 'Manufacturing', 'GD&T', 'Materials', 'Prototyping', 'Testing', 'PLM'],
    preferred: ['SolidWorks', 'AutoCAD', 'Ansys', 'MATLAB', 'Python', 'CFD', 'FEA', 'Rapid Prototyping', 'Additive Manufacturing', 'Six Sigma'],
  },
  'Other': {
    required: ['Communication', 'Problem Solving', 'Organization', 'Time Management', 'Adaptability', 'Teamwork'],
    preferred: ['Project Management', 'Analytical Skills', 'Leadership', 'Creativity', 'Customer Focus'],
  },
};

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

const DEPARTMENT_OPTIONS = [
  { value: '', label: 'Select department' },
  { value: 'Engineering', label: 'Engineering' },
  { value: 'Product & Technology', label: 'Product & Technology' },
  { value: 'Data & Analytics', label: 'Data & Analytics' },
  { value: 'Human Resources', label: 'Human Resources' },
  { value: 'Marketing', label: 'Marketing' },
  { value: 'Sales', label: 'Sales' },
  { value: 'Finance & Accounting', label: 'Finance & Accounting' },
  { value: 'Operations', label: 'Operations' },
  { value: 'Customer Support', label: 'Customer Support' },
  { value: 'Design', label: 'Design' },
  { value: 'Legal', label: 'Legal' },
  { value: 'Administration', label: 'Administration' },
  { value: 'Other', label: 'Other' },
];

const JOB_CATEGORY_OPTIONS = [
  { value: '', label: 'Select job category' },
  { value: 'Software Development', label: 'Software Development' },
  { value: 'Data Science & Analytics', label: 'Data Science & Analytics' },
  { value: 'IT & Networking', label: 'IT & Networking' },
  { value: 'Design & Creative', label: 'Design & Creative' },
  { value: 'Business & Management', label: 'Business & Management' },
  { value: 'Marketing', label: 'Marketing' },
  { value: 'Finance', label: 'Finance' },
  { value: 'Human Resources', label: 'Human Resources' },
  { value: 'Sales', label: 'Sales' },
  { value: 'Customer Service', label: 'Customer Service' },
  { value: 'Engineering', label: 'Engineering' },
  { value: 'Other', label: 'Other' },
];

const EMPLOYMENT_TYPE_OPTIONS = [
  { value: 'Full-time', label: 'Full-time' },
  { value: 'Part-time', label: 'Part-time' },
  { value: 'Internship', label: 'Internship' },
  { value: 'Contract', label: 'Contract' },
  { value: 'Freelance', label: 'Freelance' },
  { value: 'Apprenticeship', label: 'Apprenticeship' },
  { value: 'Temporary', label: 'Temporary' },
];

const EXPERIENCE_LEVEL_OPTIONS = [
  { value: '', label: 'Select experience level' },
  { value: 'Internship', label: 'Internship' },
  { value: 'Fresher / No Experience', label: 'Fresher / No Experience' },
  { value: 'Entry Level (0-2 years)', label: 'Entry Level (0-2 years)' },
  { value: 'Junior (1-3 years)', label: 'Junior (1-3 years)' },
  { value: 'Mid-Level (3-5 years)', label: 'Mid-Level (3-5 years)' },
  { value: 'Senior (5-8 years)', label: 'Senior (5-8 years)' },
  { value: 'Lead / Principal (8+ years)', label: 'Lead / Principal (8+ years)' },
  { value: 'Executive', label: 'Executive' },
];

const JOB_PRIORITY_OPTIONS = [
  { value: 'Low', label: 'Low' },
  { value: 'Normal', label: 'Normal' },
  { value: 'High', label: 'High' },
  { value: 'Urgent', label: 'Urgent' },
];

const HIRING_TYPE_OPTIONS = [
  { value: '', label: 'Select hiring type' },
  { value: 'New Position', label: 'New Position' },
  { value: 'Replacement', label: 'Replacement' },
  { value: 'Expansion', label: 'Expansion' },
  { value: 'Temporary Requirement', label: 'Temporary Requirement' },
  { value: 'Project-Based Hiring', label: 'Project-Based Hiring' },
];

const EDUCATION_OPTIONS = [
  { value: '', label: 'Select minimum education' },
  { value: 'No Formal Education Requirement', label: 'No Formal Education Requirement' },
  { value: 'High School', label: 'High School' },
  { value: 'Diploma', label: 'Diploma' },
  { value: "Bachelor's Degree", label: "Bachelor's Degree" },
  { value: "Master's Degree", label: "Master's Degree" },
  { value: 'Doctorate', label: 'Doctorate' },
  { value: 'Professional Certification', label: 'Professional Certification' },
  { value: 'Other', label: 'Other' },
];

const LANGUAGE_PROFICIENCY_OPTIONS = [
  { value: 'Basic', label: 'Basic' },
  { value: 'Conversational', label: 'Conversational' },
  { value: 'Professional', label: 'Professional' },
  { value: 'Fluent', label: 'Fluent' },
];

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

const EMPTY_QUESTION = {
  question: '',
  type: 'text',
  required: true,
  options: '',
  knockout_answer: '',
};
const EMPTY_STAGE = { name: '', type: 'technical', duration_minutes: 30, description: '' };
const EMPTY_CERTIFICATION = { name: '', issuing_organization: '', year_obtained: '' };
const EMPTY_LANGUAGE = { language: '', proficiency: '' };
const EMPTY_MEMBER = { name: '', email: '', role: 'Hiring manager' };

// Helper functions for drag-and-drop reordering
const reorderArray = (array, fromIndex, toIndex) => {
  const newArray = [...array];
  const [removed] = newArray.splice(fromIndex, 1);
  newArray.splice(toIndex, 0, removed);
  return newArray;
};

const getDragAfterElement = (container, y) => {
  const draggableElements = [...container.querySelectorAll('[draggable="true"]:not(.dragging)')];
  return draggableElements.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) {
      return { offset: offset, element: child };
    }
    return closest;
  }, { offset: Number.NEGATIVE_INFINITY, element: null }).element;
};

const INITIAL_FORM = {
  // Step 1
  title: '',
  department: '',
  job_category: '',
  job_type: 'Full-time',
  experience_level: '',
  openings: 1,
  job_priority: 'Normal',
  hiring_type: '',
  replacement_reason: '',
  expansion_reason: '',
  replacing_employee: false,
  // Step 2: Job Description & Responsibilities
  short_summary: '',
  detailed_description: '',
  key_responsibilities: [''],
  day_to_day_activities: [''],
  role_expectations: '',
  required_deliverables: [''],
  reporting_to: '',
  team_project_info: '',
  // Step 3: Compensation & Location
  location: '',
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
  // Step 4: Skills & Qualifications
  min_education: '',
  field_of_study: [],
  min_experience: '',
  max_experience: '',
  relevant_experience_only: false,
  required_skills: [{ name: '', proficiency: 'Intermediate' }],
  preferred_skills: [{ name: '', proficiency: 'Intermediate' }],
  certifications: [],
  languages: [],
  additional_qualifications: '',
  // Step 5 (was Step 4)
  must_have_skills: '',
  nice_to_have_skills: '',
  // Step 6 (was Step 5)
  application_deadline: '',
  // Step 7 (was Step 6)
  screening_questions: [],
  // Step 8 (was Step 7)
  hiring_team: [],

  // Step 6: Hiring & Recruitment Details
  hiring_manager: '',
  recruiter_responsible: '',
  application_deadline: '',
  application_deadline_none: false,
  expected_joining_date: '',
  target_hiring_date: '',
  number_of_vacancies: 1,
  hiring_reason: '',
  interview_pipeline_stages: [
    { ...EMPTY_STAGE, name: 'Recruiter Screen', type: 'screen' },
    { ...EMPTY_STAGE, name: 'Technical Interview', type: 'technical' },
    { ...EMPTY_STAGE, name: 'Hiring Manager Interview', type: 'managerial' },
    { ...EMPTY_STAGE, name: 'Final Review', type: 'final' },
  ],
  internal_requisition_notes: '',

  // Step 7: Screening & Evaluation
  // Application Requirements
  resume_required: true,
  cover_letter_required: false,
  portfolio_required: false,
  additional_documents: [],
  min_match_threshold: '',
  auto_screening: false,
  // Screening Questions
  screening_questions: [],
  // Evaluation Criteria
  evaluation_criteria: [
    { name: 'Technical Skills', weight: 35 },
    { name: 'Relevant Experience', weight: 25 },
    { name: 'Projects', weight: 20 },
    { name: 'Education', weight: 10 },
    { name: 'Communication', weight: 10 },
  ],
  // AI Screening
  ai_screening_enabled: false,
  ai_required_skills: true,
  ai_experience_relevance: true,
  ai_education_relevance: true,
  ai_project_relevance: true,
  ai_missing_qualifications: true,
  ai_evidence_summaries: true,
  // Match Score Config
  match_required_weight: 50,
  match_preferred_weight: 30,
  match_supporting_weight: 20,
};

const ROLE_SKILL_MAP = {
  "Software Developer": [
    "Python",
    "Java",
    "Node.js",
    "SQL",
    "MongoDB",
    "REST APIs",
    "Git",
    "Docker",
    "AWS",
    "PostgreSQL",
    "Redis",
    "Linux",
  ],
  "Frontend Developer": [
    "JavaScript",
    "TypeScript",
    "React",
    "HTML",
    "CSS",
    "Tailwind CSS",
    "Next.js",
    "Vue.js",
    "Git",
    "Figma",
  ],
  "Full-Stack Developer": [
    "JavaScript",
    "TypeScript",
    "React",
    "Node.js",
    "SQL",
    "MongoDB",
    "Git",
    "Docker",
    "AWS",
    "GraphQL",
  ],
  "Data Analyst": [
    "SQL",
    "Python",
    "Pandas",
    "NumPy",
    "Data Analysis",
    "Tableau",
    "Excel",
    "PostgreSQL",
  ],
  "Data Scientist": [
    "Python",
    "Machine Learning",
    "Deep Learning",
    "TensorFlow",
    "PyTorch",
    "Pandas",
    "NumPy",
    "SQL",
    "Statistics",
  ],
  "UI/UX Designer": [
    "Figma",
    "UI/UX Design",
    "HTML",
    "CSS",
    "JavaScript",
    "Design Systems",
    "Prototyping",
  ],
  "Product Manager": [
    "Product Management",
    "Agile",
    "Scrum",
    "Analytics",
    "SQL",
    "Communication",
    "Leadership",
  ],
  "DevOps Engineer": [
    "AWS",
    "Docker",
    "Kubernetes",
    "Terraform",
    "CI/CD",
    "Linux",
    "Git",
    "Python",
    "Monitoring",
  ],
  "QA Engineer": [
    "Testing",
    "Selenium",
    "Cypress",
    "Python",
    "JavaScript",
    "Git",
    "CI/CD",
  ],
  "Cybersecurity Analyst": [
    "Cybersecurity",
    "Network Security",
    "Python",
    "Linux",
    "AWS",
    "SIEM",
    "Penetration Testing",
  ],
  "Business Analyst": [
    "Analytics",
    "SQL",
    "Excel",
    "Tableau",
    "Communication",
    "Requirements Gathering",
    "Process Modeling",
  ],
  "Marketing": [
    "Marketing",
    "Analytics",
    "SEO",
    "Content Strategy",
    "Social Media",
    "Google Ads",
    "Email Marketing",
  ],
  "Finance": [
    "Finance",
    "Excel",
    "Financial Modeling",
    "Analytics",
    "Python",
    "Risk Management",
  ],
  "Machine Learning Engineer": [
    "Python",
    "Machine Learning",
    "Deep Learning",
    "TensorFlow",
    "PyTorch",
    "MLOps",
    "Docker",
    "Kubernetes",
  ],
  "Cloud Architect": [
    "AWS",
    "Azure",
    "GCP",
    "Terraform",
    "Kubernetes",
    "Docker",
    "System Design",
    "Linux",
  ],
  "Mobile Developer": [
    "React Native",
    "Flutter",
    "Swift",
    "Kotlin",
    "JavaScript",
    "TypeScript",
    "Git",
  ],
  "Site Reliability Engineer": [
    "Linux",
    "Python",
    "Go",
    "Kubernetes",
    "Monitoring",
    "Prometheus",
    "Grafana",
    "AWS",
    "Terraform",
  ],
};

const TITLE_DEPARTMENT_MAP = {
  'Software Engineer': 'Engineering',
  'Backend Engineer': 'Engineering',
  'Frontend Engineer': 'Engineering',
  'Full Stack Engineer': 'Engineering',
  'Full-Stack Engineer': 'Engineering',
  'Software Developer': 'Engineering',
  'Backend Developer': 'Engineering',
  'Frontend Developer': 'Engineering',
  'Full Stack Developer': 'Engineering',
  'Full-Stack Developer': 'Engineering',
  'DevOps Engineer': 'Engineering',
  'Site Reliability Engineer': 'Engineering',
  'Platform Engineer': 'Engineering',
  'Mobile Developer': 'Engineering',
  'iOS Developer': 'Engineering',
  'Android Developer': 'Engineering',
  'React Native Developer': 'Engineering',
  'Flutter Developer': 'Engineering',
  'Machine Learning Engineer': 'Engineering',
  'ML Engineer': 'Engineering',
  'Data Engineer': 'Engineering',
  'Cloud Engineer': 'Engineering',
  'Cloud Architect': 'Engineering',
  'Solutions Architect': 'Engineering',
  'Systems Engineer': 'Engineering',
  'Embedded Engineer': 'Engineering',
  'Firmware Engineer': 'Engineering',
  'Hardware Engineer': 'Engineering',
  'Test Engineer': 'Engineering',
  'QA Engineer': 'Engineering',
  'Automation Engineer': 'Engineering',
  'Security Engineer': 'Engineering',
  'Application Security Engineer': 'Engineering',
  'Data Scientist': 'Data & Analytics',
  'Data Analyst': 'Data & Analytics',
  'Business Intelligence Analyst': 'Data & Analytics',
  'BI Analyst': 'Data & Analytics',
  'Data Science Manager': 'Data & Analytics',
  'Analytics Engineer': 'Data & Analytics',
  'ML Researcher': 'Data & Analytics',
  'Research Scientist': 'Data & Analytics',
  'Statistician': 'Data & Analytics',
  'Quantitative Analyst': 'Data & Analytics',
  'Product Manager': 'Product & Technology',
  'Technical Product Manager': 'Product & Technology',
  'Product Owner': 'Product & Technology',
  'VP Product': 'Product & Technology',
  'Head of Product': 'Product & Technology',
  'Program Manager': 'Product & Technology',
  'Technical Program Manager': 'Product & Technology',
  'Project Manager': 'Product & Technology',
  'UX Designer': 'Design',
  'UI Designer': 'Design',
  'UX/UI Designer': 'Design',
  'Product Designer': 'Design',
  'UX Researcher': 'Design',
  'Visual Designer': 'Design',
  'Graphic Designer': 'Design',
  'Brand Designer': 'Design',
  'Design Systems Designer': 'Design',
  'Creative Director': 'Design',
  'Marketing Manager': 'Marketing',
  'Digital Marketing Manager': 'Marketing',
  'Growth Marketing Manager': 'Marketing',
  'Content Marketing Manager': 'Marketing',
  'SEO Specialist': 'Marketing',
  'SEM Specialist': 'Marketing',
  'Social Media Manager': 'Marketing',
  'Performance Marketing Manager': 'Marketing',
  'CMO': 'Marketing',
  'VP Marketing': 'Marketing',
  'Sales Manager': 'Sales',
  'Account Executive': 'Sales',
  'Sales Development Representative': 'Sales',
  'SDR': 'Sales',
  'Business Development Manager': 'Sales',
  'BDR': 'Sales',
  'Account Manager': 'Sales',
  'Sales Engineer': 'Sales',
  'VP Sales': 'Sales',
  'Head of Sales': 'Sales',
  'CRO': 'Sales',
  'Financial Analyst': 'Finance & Accounting',
  'Accountant': 'Finance & Accounting',
  'Finance Manager': 'Finance & Accounting',
  'Controller': 'Finance & Accounting',
  'FP&A Analyst': 'Finance & Accounting',
  'Treasury Analyst': 'Finance & Accounting',
  'Tax Accountant': 'Finance & Accounting',
  'CFO': 'Finance & Accounting',
  'VP Finance': 'Finance & Accounting',
  'HR Manager': 'Human Resources',
  'HR Business Partner': 'Human Resources',
  'Recruiter': 'Human Resources',
  'Technical Recruiter': 'Human Resources',
  'Talent Acquisition Manager': 'Human Resources',
  'People Operations Manager': 'Human Resources',
  'HR Generalist': 'Human Resources',
  'Compensation Analyst': 'Human Resources',
  'Benefits Specialist': 'Human Resources',
  'CHRO': 'Human Resources',
  'VP People': 'Human Resources',
  'Operations Manager': 'Operations',
  'Operations Analyst': 'Operations',
  'Supply Chain Manager': 'Operations',
  'Logistics Manager': 'Operations',
  'Program Manager': 'Operations',
  'Project Manager': 'Operations',
  'COO': 'Operations',
  'VP Operations': 'Operations',
  'Customer Success Manager': 'Customer Support',
  'CSM': 'Customer Support',
  'Customer Support Specialist': 'Customer Support',
  'Support Engineer': 'Customer Support',
  'Technical Support Engineer': 'Customer Support',
  'Customer Experience Manager': 'Customer Support',
  'VP Customer Success': 'Customer Support',
  'Legal Counsel': 'Legal',
  'Corporate Counsel': 'Legal',
  'Compliance Officer': 'Legal',
  'General Counsel': 'Legal',
  'Paralegal': 'Legal',
  'Executive Assistant': 'Administration',
  'Office Manager': 'Administration',
  'Administrative Assistant': 'Administration',
  'Intern': 'Other',
  'Internship': 'Other',
};

const TITLE_CATEGORY_MAP = {
  'Software Engineer': 'Software Development',
  'Backend Engineer': 'Software Development',
  'Frontend Engineer': 'Software Development',
  'Full Stack Engineer': 'Software Development',
  'Full-Stack Engineer': 'Software Development',
  'Software Developer': 'Software Development',
  'Backend Developer': 'Software Development',
  'Frontend Developer': 'Software Development',
  'Full Stack Developer': 'Software Development',
  'Full-Stack Developer': 'Software Development',
  'Mobile Developer': 'Software Development',
  'iOS Developer': 'Software Development',
  'Android Developer': 'Software Development',
  'React Native Developer': 'Software Development',
  'Flutter Developer': 'Software Development',
  'Web Developer': 'Software Development',
  'JavaScript Developer': 'Software Development',
  'Python Developer': 'Software Development',
  'Java Developer': 'Software Development',
  'Go Developer': 'Software Development',
  'Rust Developer': 'Software Development',
  'C++ Developer': 'Software Development',
  'C# Developer': 'Software Development',
  '.NET Developer': 'Software Development',
  'PHP Developer': 'Software Development',
  'Ruby Developer': 'Software Development',
  'TypeScript Developer': 'Software Development',
  'Node.js Developer': 'Software Development',
  'Data Scientist': 'Data Science & Analytics',
  'Data Analyst': 'Data Science & Analytics',
  'Business Intelligence Analyst': 'Data Science & Analytics',
  'BI Analyst': 'Data Science & Analytics',
  'Data Science Manager': 'Data Science & Analytics',
  'Analytics Engineer': 'Data Science & Analytics',
  'ML Researcher': 'Data Science & Analytics',
  'Research Scientist': 'Data Science & Analytics',
  'Statistician': 'Data Science & Analytics',
  'Quantitative Analyst': 'Data Science & Analytics',
  'Machine Learning Engineer': 'Data Science & Analytics',
  'ML Engineer': 'Data Science & Analytics',
  'AI Engineer': 'Data Science & Analytics',
  'NLP Engineer': 'Data Science & Analytics',
  'Computer Vision Engineer': 'Data Science & Analytics',
  'Data Engineer': 'Data Science & Analytics',
  'ETL Developer': 'Data Science & Analytics',
  'DevOps Engineer': 'IT & Networking',
  'Site Reliability Engineer': 'IT & Networking',
  'SRE': 'IT & Networking',
  'Platform Engineer': 'IT & Networking',
  'Cloud Engineer': 'IT & Networking',
  'Cloud Architect': 'IT & Networking',
  'Solutions Architect': 'IT & Networking',
  'Systems Engineer': 'IT & Networking',
  'Network Engineer': 'IT & Networking',
  'Security Engineer': 'IT & Networking',
  'Application Security Engineer': 'IT & Networking',
  'Infrastructure Engineer': 'IT & Networking',
  'Systems Administrator': 'IT & Networking',
  'Database Administrator': 'IT & Networking',
  'DBA': 'IT & Networking',
  'UX Designer': 'Design & Creative',
  'UI Designer': 'Design & Creative',
  'UX/UI Designer': 'Design & Creative',
  'Product Designer': 'Design & Creative',
  'UX Researcher': 'Design & Creative',
  'Visual Designer': 'Design & Creative',
  'Graphic Designer': 'Design & Creative',
  'Brand Designer': 'Design & Creative',
  'Design Systems Designer': 'Design & Creative',
  'Creative Director': 'Design & Creative',
  'Motion Designer': 'Design & Creative',
  'Interaction Designer': 'Design & Creative',
  'Product Manager': 'Business & Management',
  'Technical Product Manager': 'Business & Management',
  'Product Owner': 'Business & Management',
  'VP Product': 'Business & Management',
  'Head of Product': 'Business & Management',
  'Program Manager': 'Business & Management',
  'Technical Program Manager': 'Business & Management',
  'Project Manager': 'Business & Management',
  'Delivery Manager': 'Business & Management',
  'Scrum Master': 'Business & Management',
  'Agile Coach': 'Business & Management',
  'Marketing Manager': 'Marketing',
  'Digital Marketing Manager': 'Marketing',
  'Growth Marketing Manager': 'Marketing',
  'Content Marketing Manager': 'Marketing',
  'SEO Specialist': 'Marketing',
  'SEM Specialist': 'Marketing',
  'Social Media Manager': 'Marketing',
  'Performance Marketing Manager': 'Marketing',
  'CMO': 'Marketing',
  'VP Marketing': 'Marketing',
  'Brand Manager': 'Marketing',
  'Communications Manager': 'Marketing',
  'Financial Analyst': 'Finance',
  'Accountant': 'Finance',
  'Finance Manager': 'Finance',
  'Controller': 'Finance',
  'FP&A Analyst': 'Finance',
  'Treasury Analyst': 'Finance',
  'Tax Accountant': 'Finance',
  'CFO': 'Finance',
  'VP Finance': 'Finance',
  'Investment Analyst': 'Finance',
  'Risk Analyst': 'Finance',
  'HR Manager': 'Human Resources',
  'HR Business Partner': 'Human Resources',
  'Recruiter': 'Human Resources',
  'Technical Recruiter': 'Human Resources',
  'Talent Acquisition Manager': 'Human Resources',
  'People Operations Manager': 'Human Resources',
  'HR Generalist': 'Human Resources',
  'Compensation Analyst': 'Human Resources',
  'Benefits Specialist': 'Human Resources',
  'CHRO': 'Human Resources',
  'VP People': 'Human Resources',
  'Diversity & Inclusion Manager': 'Human Resources',
  'Sales Manager': 'Sales',
  'Account Executive': 'Sales',
  'Sales Development Representative': 'Sales',
  'SDR': 'Sales',
  'Business Development Manager': 'Sales',
  'BDR': 'Sales',
  'Account Manager': 'Sales',
  'Sales Engineer': 'Sales',
  'VP Sales': 'Sales',
  'Head of Sales': 'Sales',
  'CRO': 'Sales',
  'Sales Operations Manager': 'Sales',
  'Mechanical Engineer': 'Engineering',
  'Electrical Engineer': 'Engineering',
  'Civil Engineer': 'Engineering',
  'Chemical Engineer': 'Engineering',
  'Aerospace Engineer': 'Engineering',
  'Biomedical Engineer': 'Engineering',
  'Manufacturing Engineer': 'Engineering',
  'Process Engineer': 'Engineering',
  'Quality Engineer': 'Engineering',
  'Test Engineer': 'Engineering',
  'Automation Engineer': 'Engineering',
  'Embedded Engineer': 'Engineering',
  'Firmware Engineer': 'Engineering',
  'Hardware Engineer': 'Engineering',
  'Customer Success Manager': 'Customer Service',
  'CSM': 'Customer Service',
  'Customer Support Specialist': 'Customer Service',
  'Support Engineer': 'Customer Service',
  'Technical Support Engineer': 'Customer Service',
  'Customer Experience Manager': 'Customer Service',
  'VP Customer Success': 'Customer Service',
  'Customer Support Manager': 'Customer Service',
  'Intern': 'Other',
  'Internship': 'Other',
  'Legal Counsel': 'Legal',
  'Corporate Counsel': 'Legal',
  'Compliance Officer': 'Legal',
  'General Counsel': 'Legal',
  'Paralegal': 'Legal',
  'Executive Assistant': 'Administration',
  'Office Manager': 'Administration',
  'Administrative Assistant': 'Administration',
  'Intern': 'Other',
  'Internship': 'Other',
  'Legal Counsel': 'Legal',
  'Corporate Counsel': 'Legal',
  'Compliance Officer': 'Legal',
  'General Counsel': 'Legal',
  'Paralegal': 'Legal',
  'Executive Assistant': 'Administration',
  'Office Manager': 'Administration',
  'Administrative Assistant': 'Administration',
};

const getJobCategoryFromTitle = (title) => {
  if (!title) return '';
  const normalized = title.trim().toLowerCase();
  
  for (const [key, cat] of Object.entries(TITLE_CATEGORY_MAP)) {
    if (key.toLowerCase() === normalized) return cat;
  }
  
  for (const [key, cat] of Object.entries(TITLE_CATEGORY_MAP)) {
    if (normalized.includes(key.toLowerCase())) return cat;
  }
  
  const softwareKeywords = ['engineer', 'developer', 'architect', 'devops', 'sre', 'backend', 'frontend', 'fullstack', 'full stack', 'mobile', 'ios', 'android', 'ml', 'machine learning', 'data engineer', 'cloud', 'platform', 'systems', 'embedded', 'firmware', 'hardware', 'test', 'qa', 'automation', 'security', 'javascript', 'typescript', 'python', 'java', 'go', 'rust', 'c++', 'c#', '.net', 'php', 'ruby', 'node', 'react', 'vue', 'angular'];
  const dataKeywords = ['data scientist', 'data analyst', 'bi analyst', 'business intelligence', 'analytics engineer', 'ml researcher', 'research scientist', 'statistician', 'quant', 'ml engineer', 'machine learning', 'ai engineer', 'nlp', 'computer vision', 'data engineer', 'etl'];
  const itKeywords = ['devops', 'sre', 'platform', 'cloud', 'solutions architect', 'systems engineer', 'network engineer', 'infrastructure', 'systems administrator', 'database administrator', 'dba'];
  const designKeywords = ['designer', 'ux', 'ui', 'visual', 'graphic', 'brand', 'creative director', 'design system', 'motion', 'interaction'];
  const businessKeywords = ['product manager', 'product owner', 'program manager', 'technical program manager', 'project manager', 'delivery manager', 'scrum master', 'agile coach'];
  const marketingKeywords = ['marketing', 'seo', 'sem', 'social media', 'growth', 'content marketing', 'cmo'];
  const financeKeywords = ['financial analyst', 'accountant', 'finance manager', 'controller', 'fp&a', 'treasury', 'tax', 'cfo'];
  const hrKeywords = ['hr', 'recruiter', 'talent acquisition', 'people operations', 'compensation', 'benefits', 'chro'];
  const salesKeywords = ['sales', 'account executive', 'account manager', 'sdr', 'bdr', 'business development', 'sales engineer', 'cro'];
  const engKeywords = ['mechanical engineer', 'electrical engineer', 'civil engineer', 'chemical engineer', 'aerospace', 'biomedical', 'manufacturing', 'process engineer', 'quality engineer'];
  const supportKeywords = ['customer success', 'csm', 'customer support', 'support engineer', 'customer experience'];
  const legalKeywords = ['legal counsel', 'corporate counsel', 'compliance', 'general counsel', 'paralegal'];
  const adminKeywords = ['executive assistant', 'office manager', 'administrative assistant'];
  
  if (softwareKeywords.some(k => normalized.includes(k))) return 'Software Development';
  if (dataKeywords.some(k => normalized.includes(k))) return 'Data Science & Analytics';
  if (itKeywords.some(k => normalized.includes(k))) return 'IT & Networking';
  if (designKeywords.some(k => normalized.includes(k))) return 'Design & Creative';
  if (businessKeywords.some(k => normalized.includes(k))) return 'Business & Management';
  if (marketingKeywords.some(k => normalized.includes(k))) return 'Marketing';
  if (financeKeywords.some(k => normalized.includes(k))) return 'Finance';
  if (hrKeywords.some(k => normalized.includes(k))) return 'Human Resources';
  if (salesKeywords.some(k => normalized.includes(k))) return 'Sales';
  if (engKeywords.some(k => normalized.includes(k))) return 'Engineering';
  if (supportKeywords.some(k => normalized.includes(k))) return 'Customer Service';
  if (legalKeywords.some(k => normalized.includes(k))) return 'Legal';
  if (adminKeywords.some(k => normalized.includes(k))) return 'Administration';
  
  return '';
};

const getDepartmentFromTitle = (title) => {
  if (!title) return '';
  const normalized = title.trim().toLowerCase();
  
  for (const [key, dept] of Object.entries(TITLE_DEPARTMENT_MAP)) {
    if (key.toLowerCase() === normalized) return dept;
  }
  
  for (const [key, dept] of Object.entries(TITLE_DEPARTMENT_MAP)) {
    if (normalized.includes(key.toLowerCase())) return dept;
  }
  
  const engineeringKeywords = ['engineer', 'developer', 'architect', 'devops', 'sre', 'backend', 'frontend', 'fullstack', 'full stack', 'mobile', 'ios', 'android', 'ml', 'machine learning', 'data engineer', 'cloud', 'platform', 'systems', 'embedded', 'firmware', 'hardware', 'test', 'qa', 'automation', 'security'];
  const dataKeywords = ['data scientist', 'data analyst', 'bi analyst', 'business intelligence', 'analytics engineer', 'ml researcher', 'research scientist', 'statistician', 'quant'];
  const productKeywords = ['product manager', 'product owner', 'program manager', 'technical program manager', 'project manager'];
  const designKeywords = ['designer', 'ux', 'ui', 'visual', 'graphic', 'brand', 'creative director', 'design system'];
  const marketingKeywords = ['marketing', 'seo', 'sem', 'social media', 'growth', 'content marketing', 'cmo'];
  const salesKeywords = ['sales', 'account executive', 'account manager', 'sdr', 'bdr', 'business development', 'sales engineer', 'cro'];
  const financeKeywords = ['financial analyst', 'accountant', 'finance manager', 'controller', 'fp&a', 'treasury', 'tax', 'cfo'];
  const hrKeywords = ['hr', 'recruiter', 'talent acquisition', 'people operations', 'compensation', 'benefits', 'chro'];
  const operationsKeywords = ['operations', 'supply chain', 'logistics', 'project manager', 'coo'];
  const supportKeywords = ['customer success', 'csm', 'customer support', 'support engineer', 'customer experience'];
  const legalKeywords = ['legal counsel', 'corporate counsel', 'compliance', 'general counsel', 'paralegal'];
  const adminKeywords = ['executive assistant', 'office manager', 'administrative assistant'];
  
  if (engineeringKeywords.some(k => normalized.includes(k))) return 'Engineering';
  if (dataKeywords.some(k => normalized.includes(k))) return 'Data & Analytics';
  if (productKeywords.some(k => normalized.includes(k))) return 'Product & Technology';
  if (designKeywords.some(k => normalized.includes(k))) return 'Design';
  if (marketingKeywords.some(k => normalized.includes(k))) return 'Marketing';
  if (salesKeywords.some(k => normalized.includes(k))) return 'Sales';
  if (financeKeywords.some(k => normalized.includes(k))) return 'Finance & Accounting';
  if (hrKeywords.some(k => normalized.includes(k))) return 'Human Resources';
  if (operationsKeywords.some(k => normalized.includes(k))) return 'Operations';
  if (supportKeywords.some(k => normalized.includes(k))) return 'Customer Support';
  if (legalKeywords.some(k => normalized.includes(k))) return 'Legal';
  if (adminKeywords.some(k => normalized.includes(k))) return 'Administration';
  
  return '';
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

function StepIndicator({ currentStep, totalSteps, steps }) {
  return (
    <div className="flex items-center justify-between p-2 bg-surface-container-low rounded-xl border border-surface-container-high">
      <div className="flex items-center gap-2">
        {steps.map((step, idx) => (
          <React.Fragment key={step.id}>
            <div className="flex items-center gap-1">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-all ${
                  idx < currentStep
                    ? 'bg-secondary-container text-on-secondary-fixed'
                    : idx === currentStep
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                {idx < currentStep ? (
                  <span className="material-symbols-outlined text-[10px]">check</span>
                ) : (
                  idx + 1
                )}
              </div>
              {idx < steps.length - 1 && (
                <div
                  className={`w-10 h-px hidden md:block ${
                    idx < currentStep ? 'bg-secondary-container' : 'bg-surface-container-high'
                  }`}
                />
              )}
            </div>
          </React.Fragment>
        ))}
      </div>
      <div className="text-right">
        <p className="text-xs font-bold text-on-surface-variant">
          Step {currentStep + 1} of {totalSteps}
        </p>
        <p className="text-[10px] text-on-surface-variant/60 mt-0.5">
          {steps[currentStep].label}
        </p>
      </div>
    </div>
  );
}

export default function PostJobModal({ isOpen, onClose, onJobCreated, user, isAuthenticated }) {
  const [authMode, setAuthModeState] = useState(() => localStorage.getItem('jobify_auth_mode') || 'signin');
  const setAuthMode = (m) => { localStorage.setItem('jobify_auth_mode', m); setAuthModeState(m); };
  const [email, setEmail] = useState(() => localStorage.getItem('jobify_form_email') || '');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const { showError, showSuccess } = useToast();

  // Guard: Only allow authenticated employers to create job postings
  useEffect(() => {
    if (isOpen && isAuthenticated && user && user.role !== 'employer') {
      onClose();
    } else if (isOpen && isAuthenticated && !user) {
      // Authenticated but user not loaded yet - wait for bootstrap
      return;
    } else if (isOpen && !isAuthenticated) {
      onClose();
    }
  }, [isOpen, isAuthenticated, user, onClose]);

  const STEPS = [
    { id: 'basic', label: 'Basic Job Information', validate: () => validateStep(0) },
    { id: 'description', label: 'Job Description & Responsibilities', validate: () => validateStep(1) },
    { id: 'compensation', label: 'Compensation & Benefits', validate: () => validateStep(2) },
    { id: 'location', label: 'Work Location & Schedule', validate: () => validateStep(3) },
    { id: 'qualifications', label: 'Skills & Qualifications', validate: () => validateStep(4) },
    { id: 'hiring', label: 'Hiring & Recruitment', validate: () => validateStep(4) },
    { id: 'screening_eval', label: 'Screening & Evaluation', validate: () => validateStep(5) },
  ];

  useEffect(() => {
    if (!isOpen) return;
    jobsAPI
      .templates()
      .then((res) => setTemplates(res.data || []))
      .catch(() => setTemplates([]));
  }, [isOpen]);

  // Prefill fields from user/company data when modal opens
  useEffect(() => {
    if (!isOpen || !user) return;
    setFormData((prev) => ({
      ...prev,
      company_name: prev.company_name || user.company_name || '',
      department: prev.department || user.department || '',
      job_category: prev.job_category || (user.industry ? user.industry : ''),
      hiring_type: prev.hiring_type || 'New Position',
      job_priority: prev.job_priority || 'Normal',
      job_type: prev.job_type || 'Full-time',
      experience_level: prev.experience_level || '',
    }));
  }, [isOpen, user]);

  // Auto-apply selected template when templates load
  useEffect(() => {
    if (!selectedTemplate || templates.length === 0) return;
    const template = templates.find((t) => t.id === selectedTemplate);
    if (template) {
      applyTemplate(selectedTemplate);
    }
  }, [templates, selectedTemplate]);

  // Auto-fill department and job category based on job title
  useEffect(() => {
    if (!formData.title) return;
    const inferredDept = getDepartmentFromTitle(formData.title);
    const inferredCat = getJobCategoryFromTitle(formData.title);
    setFormData((prev) => {
      const updates = {};
      if (inferredDept && prev.department !== inferredDept) updates.department = inferredDept;
      if (inferredCat && prev.job_category !== inferredCat) updates.job_category = inferredCat;
      return Object.keys(updates).length > 0 ? { ...prev, ...updates } : prev;
    });
  }, [formData.title]);

  // Persist form data to localStorage
  useEffect(() => {
    if (!isOpen) return;
    const storageKey = 'post_job_modal_draft';
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setFormData((prev) => ({ ...prev, ...parsed }));
        if (parsed._meta) {
          if (parsed._meta.currentStep !== undefined) setCurrentStep(parsed._meta.currentStep);
          if (parsed._meta.selectedTemplate) setSelectedTemplate(parsed._meta.selectedTemplate);
        }
      } catch (e) {
        console.warn('Failed to parse draft:', e);
      }
    }
  }, [isOpen]);

  // Save form data to localStorage on changes (debounced)
  useEffect(() => {
    if (!isOpen) return;
    const storageKey = 'post_job_modal_draft';
    const timeoutId = setTimeout(() => {
      const dataToSave = {
        ...formData,
        _meta: {
          currentStep,
          selectedTemplate,
        },
      };
      localStorage.setItem(storageKey, JSON.stringify(dataToSave));
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [formData, currentStep, selectedTemplate, isOpen]);

  // Clear draft when modal closes (with small delay to allow submit to complete)
  useEffect(() => {
    if (isOpen) return;
    const storageKey = 'post_job_modal_draft';
    const timeoutId = setTimeout(() => {
      localStorage.removeItem(storageKey);
    }, 1000);
    return () => clearTimeout(timeoutId);
  }, [isOpen]);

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
      // Step 1: Basic Job Information
      title: template.default_title || prev.title,
      department: template.department || prev.department,
      job_category: template.job_category || prev.job_category,
      job_type: template.job_type || prev.job_type,
      experience_level: template.experience_level || prev.experience_level,
      openings: template.openings ?? prev.openings,
      job_priority: template.job_priority || prev.job_priority,
      hiring_type: template.hiring_type || prev.hiring_type,
      // Step 2: Compensation & Location
      location: template.location || prev.location,
      work_arrangement: template.work_arrangement || prev.work_arrangement,
      seniority: template.seniority || prev.seniority,
      min_experience_years: template.min_experience_years ?? prev.min_experience_years,
      max_experience_years: template.max_experience_years ?? prev.max_experience_years,
      salary_currency: template.salary_currency || prev.salary_currency,
      salary_period: template.salary_period || prev.salary_period,
      salary_min: template.salary_min ?? prev.salary_min,
      salary_max: template.salary_max ?? prev.salary_max,
      salary_range: template.salary_range || prev.salary_range,
      category: template.category || prev.category,
      // Step 3: Skills & Requirements
      description: template.description || prev.description,
      requirements: (template.requirements || []).join('\n'),
      must_have_skills: (template.must_have_skills || []).join(', '),
      nice_to_have_skills: (template.nice_to_have_skills || []).join(', '),
      // Step 4: Application Deadline
      application_deadline: template.application_deadline || prev.application_deadline,
      // Step 5: Screening & Interview
      interview_pipeline_stages: (template.interview_stages || []).map((stage, index) => ({
        name: stage.name,
        type: stage.type,
        duration_minutes: stage.duration_minutes ?? 30,
        description: stage.description || '',
      })),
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
      // Step 6: Hiring Team
      hiring_team: (template.hiring_team || []).map((member) => ({
        name: member.name,
        email: member.email,
        role: member.role || 'Hiring manager',
      })),
      // Step 2: Job Description & Responsibilities
      short_summary: template.short_summary || prev.short_summary,
      detailed_description: template.detailed_description || prev.detailed_description,
      key_responsibilities: template.key_responsibilities || prev.key_responsibilities,
      day_to_day_activities: template.day_to_day_activities || prev.day_to_day_activities,
      role_expectations: template.role_expectations || prev.role_expectations,
      required_deliverables: template.required_deliverables || prev.required_deliverables,
      reporting_to: template.reporting_to || prev.reporting_to,
      team_project_info: template.team_project_info || prev.team_project_info,
      // Step 4: Skills & Qualifications
      min_education: template.min_education || prev.min_education,
      field_of_study: template.field_of_study || prev.field_of_study,
      min_experience: template.min_experience ?? prev.min_experience,
      max_experience: template.max_experience ?? prev.max_experience,
      relevant_experience_only: template.relevant_experience_only ?? prev.relevant_experience_only,
      required_skills: template.required_skills || prev.required_skills,
      preferred_skills: template.preferred_skills || prev.preferred_skills,
      certifications: template.certifications || prev.certifications,
      languages: template.languages || prev.languages,
      additional_qualifications: template.additional_qualifications || prev.additional_qualifications,
      // Step 7: Screening & Evaluation
      resume_required: template.resume_required ?? prev.resume_required,
      cover_letter_required: template.cover_letter_required ?? prev.cover_letter_required,
      portfolio_required: template.portfolio_required ?? prev.portfolio_required,
      additional_documents: template.additional_documents || prev.additional_documents,
      min_match_threshold: template.min_match_threshold ?? prev.min_match_threshold,
      auto_screening: template.auto_screening ?? prev.auto_screening,
      screening_questions: template.screening_questions || prev.screening_questions,
      evaluation_criteria: template.evaluation_criteria || prev.evaluation_criteria,
      ai_screening_enabled: template.ai_screening_enabled ?? prev.ai_screening_enabled,
      ai_required_skills: template.ai_required_skills ?? prev.ai_required_skills,
      ai_experience_relevance: template.ai_experience_relevance ?? prev.ai_experience_relevance,
      ai_education_relevance: template.ai_education_relevance ?? prev.ai_education_relevance,
      ai_project_relevance: template.ai_project_relevance ?? prev.ai_project_relevance,
      ai_missing_qualifications: template.ai_missing_qualifications ?? prev.ai_missing_qualifications,
      ai_evidence_summaries: template.ai_evidence_summaries ?? prev.ai_evidence_summaries,
      match_required_weight: template.match_required_weight ?? prev.match_required_weight,
      match_preferred_weight: template.match_preferred_weight ?? prev.match_preferred_weight,
      match_supporting_weight: template.match_supporting_weight ?? prev.match_supporting_weight,
    }));
  };

  const handleAIGenerate = async () => {
    console.log('AI Generate called, formData:', { title: formData.title, department: formData.department, experience_level: formData.experience_level, loading });
    if (!formData.title || !formData.department || !formData.experience_level) {
      console.log('Validation failed - missing required fields');
      setErrors({ ai_generate: 'Please fill in Job Title, Department, and Experience Level first.' });
      return;
    }
    if (loading) {
      console.log('Already loading, skipping');
      return;
    }
    console.log('Making API call...');
    setErrors({});
    setLoading(true);
    try {
      const res = await api.post('/api/v1/ai/generate-job-description', {
        title: formData.title,
        department: formData.department,
        experience_level: formData.experience_level,
        skills: splitList(formData.must_have_skills),
        seniority: formData.seniority,
      });
      console.log('API response:', res.data);
      const data = res.data;
      setFormData((prev) => ({
        ...prev,
        short_summary: data.short_summary || prev.short_summary,
        detailed_description: data.detailed_description || prev.detailed_description,
        key_responsibilities: data.key_responsibilities || prev.key_responsibilities,
        day_to_day_activities: data.day_to_day_activities || prev.day_to_day_activities,
        role_expectations: data.role_expectations || prev.role_expectations,
        required_deliverables: data.required_deliverables || prev.required_deliverables,
        team_project_info: data.team_project_info || prev.team_project_info,
        reporting_to: data.reporting_to || prev.reporting_to,
      }));
    } catch (err) {
      console.error('API error:', err);
      const detail = err.response?.data?.detail;
      setErrors({ ai_generate: detail || 'Failed to generate job description. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const validateStep = (stepIdx) => {
    const nextErrors = {};
    const data = formData;

    if (stepIdx === 0) {
      if (!data.title || data.title.trim().length < 3) nextErrors.title = 'Job title must be at least 3 characters.';
      if (!data.department) nextErrors.department = 'Department is required.';
      if (!data.job_category) nextErrors.job_category = 'Job category is required.';
      if (!data.experience_level) nextErrors.experience_level = 'Experience level is required.';
      if (!data.openings || data.openings < 1) nextErrors.openings = 'Number of openings must be at least 1.';
      if (!data.job_priority) nextErrors.job_priority = 'Job priority is required.';
      if (!data.hiring_type) nextErrors.hiring_type = 'Hiring type is required.';
      if (data.hiring_type === 'Replacement' && !data.replacing_employee) {
        nextErrors.replacing_employee = 'Please confirm if replacing an existing employee.';
      }
      if (data.hiring_type === 'Replacement' && data.replacing_employee && !data.replacement_reason) {
        nextErrors.replacement_reason = 'Replacement reason is required.';
      }
      if (data.hiring_type === 'Expansion' && !data.expansion_reason) {
        nextErrors.expansion_reason = 'Reason for expansion is required.';
      }
    }
    if (stepIdx === 1) {
      if (!data.short_summary || data.short_summary.trim().length < 10) nextErrors.short_summary = 'Short summary must be at least 10 characters.';
      if (!data.detailed_description || data.detailed_description.trim().length < 50) nextErrors.detailed_description = 'Detailed description must be at least 50 characters.';
      if (!data.key_responsibilities.some(r => r && r.trim().length > 0)) nextErrors.key_responsibilities = 'Add at least one key responsibility.';
    }
    if (stepIdx === 2) {
      if (!data.location || !data.location.trim()) nextErrors.location = 'Location is required.';
      const min = numberOrNull(data.salary_min);
      const max = numberOrNull(data.salary_max);
      if (min !== null && max !== null && min > max) nextErrors.salary_max = 'Maximum salary cannot be lower than minimum salary.';
      const minExp = numberOrNull(data.min_experience_years);
      const maxExp = numberOrNull(data.max_experience_years);
      if (minExp !== null && maxExp !== null && minExp > maxExp) nextErrors.max_experience_years = 'Maximum experience cannot be lower than minimum.';
    }
      if (stepIdx === 3) {
        if (!data.min_education) nextErrors.min_education = 'Minimum education is required.';
        if (!data.min_experience && data.min_experience !== 0) nextErrors.min_experience = 'Minimum experience is required.';
        if (!data.required_skills.some(s => s?.name?.trim().length > 0)) nextErrors.required_skills = 'Add at least one required skill.';
      }
    if (stepIdx === 4) {
      if (!data.hiring_manager) nextErrors.hiring_manager = 'Hiring manager is required.';
      if (!data.recruiter_responsible) nextErrors.recruiter_responsible = 'Recruiter responsible is required.';
      if (!data.application_deadline && !data.application_deadline_none) nextErrors.application_deadline = 'Application deadline is required (or check "No fixed deadline").';
      if (!data.number_of_vacancies || data.number_of_vacancies < 1) nextErrors.number_of_vacancies = 'Number of vacancies must be at least 1.';
    }
    if (stepIdx === 5) {
      // Screening & Evaluation validation
      const totalWeight = data.evaluation_criteria.reduce((sum, c) => sum + (Number(c.weight) || 0), 0);
      if (totalWeight !== 100) nextErrors.evaluation_criteria = 'Evaluation criteria weights must total 100%.';
      if (data.evaluation_criteria.some(c => !c.name || !c.weight)) nextErrors.evaluation_criteria = 'All criteria must have a name and weight.';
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
    description: formData.detailed_description.trim() ||
      (mode === 'draft' ? 'Draft requisition - add the full role brief before publishing.' : ''),
    short_summary: formData.short_summary.trim() || undefined,
    key_responsibilities: formData.key_responsibilities.filter(r => r && r.trim()).map(r => r.trim()),
    day_to_day_activities: formData.day_to_day_activities.filter(a => a && a.trim()).map(a => a.trim()),
    role_expectations: formData.role_expectations.trim() || undefined,
    required_deliverables: formData.required_deliverables.filter(d => d && d.trim()).map(d => d.trim()),
    reporting_to: formData.reporting_to.trim() || undefined,
    team_project_info: formData.team_project_info.trim() || undefined,
    must_have_skills: splitList(formData.must_have_skills),
    nice_to_have_skills: splitList(formData.nice_to_have_skills),
    category: formData.category,
    interview_stages: formData.interview_pipeline_stages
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
    department: formData.department,
    job_category: formData.job_category,
    experience_level: formData.experience_level,
    openings: formData.openings,
    job_priority: formData.job_priority,
    hiring_type: formData.hiring_type,
    replacement_reason: formData.replacement_reason,
    expansion_reason: formData.expansion_reason,
    replacing_employee: formData.replacing_employee,
    reporting_to: formData.reporting_to.trim() || undefined,
    team_project_info: formData.team_project_info.trim() || undefined,
    role_expectations: formData.role_expectations.trim() || undefined,
    required_deliverables: formData.required_deliverables.filter(d => d && d.trim()).map(d => d.trim()),
    // New qualifications fields
    min_education: formData.min_education || undefined,
    field_of_study: formData.field_of_study.filter(s => s && s.trim()).map(s => s.trim()),
    min_experience: numberOrNull(formData.min_experience),
    max_experience: numberOrNull(formData.max_experience),
    relevant_experience_only: formData.relevant_experience_only,
    required_skills: formData.required_skills
      .filter(s => s && s.name && s.name.trim())
      .map(s => ({ name: s.name.trim(), proficiency: s.proficiency || 'Intermediate' })),
    preferred_skills: formData.preferred_skills
      .filter(s => s && s.name && s.name.trim())
      .map(s => ({ name: s.name.trim(), proficiency: s.proficiency || 'Intermediate' })),
    certifications: formData.certifications
      .filter(c => c.name && c.name.trim())
      .map(c => ({
        name: c.name.trim(),
        issuing_organization: c.issuing_organization?.trim() || undefined,
        year_obtained: c.year_obtained ? Number(c.year_obtained) : undefined,
      })),
    languages: formData.languages
      .filter(l => l.language && l.language.trim())
      .map(l => ({
        language: l.language.trim(),
        proficiency: l.proficiency || undefined,
      })),
    additional_qualifications: formData.additional_qualifications.trim() || undefined,
  });

  const handleSubmit = async (event, mode) => {
    event.preventDefault();
    const stepErrors = validateStep(currentStep);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    // Validate all steps
    const allErrors = {};
    STEPS.forEach((_, idx) => {
      const errs = validateStep(idx);
      Object.assign(allErrors, errs);
    });
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      // Find first step with error and go there
      const firstErrorStep = STEPS.findIndex((_, idx) => Object.keys(validateStep(idx)).length > 0);
      if (firstErrorStep >= 0) setCurrentStep(firstErrorStep);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await onJobCreated(buildPayload(mode));
      localStorage.removeItem('post_job_modal_draft');
      setFormData(INITIAL_FORM);
      setSelectedTemplate('');
      onClose();
    } catch (err) {
      setErrors({ submit: errorText(err) });
    } finally {
      setLoading(false);
    }
  };

  const nextStep = () => {
    const stepErrors = validateStep(currentStep);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      const firstError = Object.values(stepErrors)[0];
      if (firstError) showError(firstError);
      return;
    }
    setErrors({});
    setCurrentStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const prevStep = () => {
    setErrors({});
    setCurrentStep((s) => Math.max(s - 1, 0));
  };

  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return <Step1 formData={formData} setField={setField} errors={errors} fieldError={fieldError} inputClass={inputClass} />;
      case 1:
        return <Step2Desc formData={formData} setField={setField} setArrayItem={setArrayItem} removeArrayItem={removeArrayItem} errors={errors} fieldError={fieldError} inputClass={inputClass} handleAIGenerate={handleAIGenerate} loading={loading} />;
      case 2:
        return <Step3 formData={formData} setField={setField} errors={errors} fieldError={fieldError} inputClass={inputClass} />;
      case 3:
        return <Step4Qualifications formData={formData} setField={setField} setArrayItem={setArrayItem} removeArrayItem={removeArrayItem} errors={errors} fieldError={fieldError} inputClass={inputClass} />;
      case 4:
        return <Step6Hiring formData={formData} setField={setField} setArrayItem={setArrayItem} removeArrayItem={removeArrayItem} errors={errors} fieldError={fieldError} inputClass={inputClass} teamMembers={user?.team_members || user?.teamMembers || []} currentUser={user} />;
      case 5:
        return <Step7Screening formData={formData} setField={setField} setArrayItem={setArrayItem} removeArrayItem={removeArrayItem} errors={errors} fieldError={fieldError} inputClass={inputClass} />;
      case 6:
        return <Step8Review formData={formData} setField={setField} errors={errors} fieldError={fieldError} inputClass={inputClass} loading={loading} />;
      default:
        return null;
    }
  };

  const inputClass = (error) =>
    `w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${
      error ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high'
    }`;

  const fieldError = (key) =>
    errors[key] ? <p className="mt-1 text-[10px] font-bold text-rose-600">{errors[key]}</p> : null;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div className="fixed inset-0 bg-primary/70" />
      <div className="relative bg-surface-container-lowest w-full max-w-4xl rounded-2xl shadow-[0_24px_50px_-12px_rgba(20,48,34,0.3)] border border-surface-container-high max-h-[92vh] flex flex-col overflow-visible">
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
            onClick={() => { localStorage.removeItem('jobify_post_job_open'); onClose(); }}
            className="text-on-primary-container hover:text-on-primary p-1.5 rounded-full hover:bg-surface-container-lowest/10 transition-colors"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-6 pt-2 pb-1 shrink-0">
          <StepIndicator currentStep={currentStep} totalSteps={STEPS.length} steps={STEPS} />
        </div>

        {/* Scrollable Form Content */}
        <div className="p-6 overflow-y-auto space-y-7 flex-1 min-h-0">
          {errors.submit && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl p-3">
              {errors.submit}
            </div>
          )}

          {currentStep === 0 && (
            <>
            {/* Template quick-start - Only on Step 1 */}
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
                bordered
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
                      Delete &ldquo;{template.name}&rdquo;
                    </button>
                  ))}
                </div>
              )}
            </section>
            </>
          )}

          {/* Dynamic step content */}
          {renderStep()}
        </div>

        {/* Fixed Footer Navigation */}
        <div className="flex items-center justify-between gap-3 p-6 border-t border-surface-container-high bg-surface-container-lowest shrink-0">
          <button
            type="button"
            onClick={prevStep}
            disabled={currentStep === 0}
            className="inline-flex items-center gap-1 px-6 py-2.5 rounded-full text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-sm">chevron_left</span> Back
          </button>
          <div className="flex-1" />
          {currentStep < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={nextStep}
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold transition-all disabled:opacity-60"
            >
              Next
              <span className="material-symbols-outlined text-base">chevron_right</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={(event) => handleSubmit(event, 'draft')}
                className="inline-flex items-center gap-1 px-6 py-2.5 rounded-full border border-surface-container-high text-xs font-bold text-primary hover:bg-surface-container transition-colors disabled:opacity-60"
              >
                Save as draft
              </button>
              <button
                type="button"
                onClick={(e) => handleSubmit(e, 'published')}
                disabled={loading}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-secondary-container text-on-secondary-fixed text-xs font-bold transition-all shadow-[0_4px_16px_rgba(204,242,26,0.35)] disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-base">progress_activity</span>
                {loading ? 'Saving...' : 'Publish requisition'}
              </button>
            </div>
          )}
    </div>
      </div>
    </div>
  );
}

// Step 1: Basic Job Information
function Step1({ formData, setField, errors, fieldError, inputClass }) {
  return (
    <section>
      <div>
        <SectionTitle
          icon="badge"
          title="Basic Job Information"
          subtitle="Identify the position and establish basic requisition details."
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Job Title *</label>
            <input type="text" value={formData.title} onChange={(e) => setField('title', e.target.value)} className={inputClass(errors.title)} placeholder="e.g. Senior Backend Engineer" />
            {fieldError('title')}
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Department *</label>
            <CustomSelect value={formData.department} onChange={(v) => setField('department', v)} placeholder="Select department" options={DEPARTMENT_OPTIONS} error={!!errors.department} bordered />
            {fieldError('department')}
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Job Category *</label>
            <CustomSelect value={formData.job_category} onChange={(v) => setField('job_category', v)} placeholder="Select job category" options={JOB_CATEGORY_OPTIONS} error={!!errors.job_category} bordered />
            {fieldError('job_category')}
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Employment Type *</label>
            <div className="flex flex-wrap gap-2">
              {EMPLOYMENT_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setField('job_type', opt.value)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all border whitespace-nowrap shrink-0 ${
                    formData.job_type === opt.value
                      ? 'bg-primary text-on-primary border-primary shadow-sm'
                      : 'bg-surface-container-low text-on-surface-variant border-surface-container-high hover:border-primary/50 hover:bg-surface-container'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Experience Level *</label>
            <CustomSelect value={formData.experience_level} onChange={(v) => setField('experience_level', v)} placeholder="Select experience level" options={EXPERIENCE_LEVEL_OPTIONS} error={!!errors.experience_level} bordered />
            {fieldError('experience_level')}
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Number of Openings *</label>
            <input
              type="number"
              min="1"
              value={formData.openings}
              onChange={(e) => setField('openings', parseInt(e.target.value) || 1)}
              className={inputClass(errors.openings)}
              placeholder="e.g. 3"
            />
            {fieldError('openings')}
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Job Priority *</label>
            <div className="flex flex-wrap gap-2">
              {JOB_PRIORITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setField('job_priority', opt.value)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all border whitespace-nowrap shrink-0 ${
                    formData.job_priority === opt.value
                      ? 'bg-primary text-on-primary border-primary shadow-sm'
                      : 'bg-surface-container-low text-on-surface-variant border-surface-container-high hover:border-primary/50 hover:bg-surface-container'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Hiring Type *</label>
            <CustomSelect value={formData.hiring_type} onChange={(v) => setField('hiring_type', v)} placeholder="Select hiring type" options={HIRING_TYPE_OPTIONS} error={!!errors.hiring_type} bordered dropUp />
            {fieldError('hiring_type')}
          </div>
        </div>

        {/* Conditional fields */}
        {formData.hiring_type === 'Replacement' && (
          <div className="mt-4 p-4 rounded-xl bg-surface-container-low border border-surface-container-high space-y-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={formData.replacing_employee}
                onChange={(e) => setField('replacing_employee', e.target.checked)}
                className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary/20"
              />
              <span className="text-on-surface-variant">This is replacing an existing employee</span>
            </label>
            {formData.replacing_employee && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Replacement Reason *</label>
                <textarea rows={2} value={formData.replacement_reason} onChange={(e) => setField('replacement_reason', e.target.value)} className={inputClass(errors.replacement_reason)} placeholder="Why is this position being replaced?" />
                {fieldError('replacement_reason')}
              </div>
            )}
          </div>
        )}

        {formData.hiring_type === 'Expansion' && (
          <div className="mt-4 p-4 rounded-xl bg-surface-container-low border border-surface-container-high space-y-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Reason for Expansion *</label>
              <textarea rows={2} value={formData.expansion_reason} onChange={(e) => setField('expansion_reason', e.target.value)} className={inputClass(errors.expansion_reason)} placeholder="Why is this expansion needed?" />
              {fieldError('expansion_reason')}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// Step 2: Job Description & Responsibilities
function Step2Desc({ formData, setField, setArrayItem, removeArrayItem, errors, fieldError, inputClass, handleAIGenerate, loading }) {
  return (
    <section>
      <div>
        <SectionTitle
          icon="description"
          title="Job Description & Responsibilities"
          subtitle="Provide candidates with a clear understanding of the position, responsibilities and expected contributions."
        />
        
        {/* AI Assistant Button */}
        <div className="mb-4 flex justify-end">
          <button
            type="button"
            onClick={() => { console.log('AI Generate clicked'); handleAIGenerate(); }}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            style={{ pointerEvents: 'auto' }}
          >
            <span className="material-symbols-outlined text-sm">smart_toy</span>
            AI Job Description Assistant
          </button>
        </div>

        <div className="space-y-4">
          {/* Short Job Summary */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Short Job Summary *</label>
            <textarea
              rows={3}
              maxLength={250}
              value={formData.short_summary}
              onChange={(e) => setField('short_summary', e.target.value)}
              className={inputClass(errors.short_summary)}
              placeholder="A short introduction displayed on job cards and search results. Suggested limit: 150–250 characters."
            />
            <div className="flex justify-between text-[10px] text-on-surface-variant mt-1">
              <span>Suggested: 150–250 characters</span>
              <span>{formData.short_summary?.length || 0}/250</span>
            </div>
            {fieldError('short_summary')}
          </div>

          {/* Detailed Job Description */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Detailed Job Description *</label>
            <div className="space-y-3">
              <textarea
                rows={8}
                value={formData.detailed_description}
                onChange={(e) => setField('detailed_description', e.target.value)}
                className={inputClass(errors.detailed_description)}
                placeholder="About the Role&#10;About the Team&#10;Responsibilities&#10;Expectations&#10;What Success Looks Like"
              />
              <div className="border border-surface-container-high rounded-xl p-3 bg-surface-container-lowest overflow-y-auto">
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Live Preview (Markdown)</p>
                <div className="prose prose-sm max-w-none text-on-surface-variant">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{formData.detailed_description || '<span class="text-on-surface-variant/50">No description provided</span>'}</ReactMarkdown>
                </div>
              </div>
            </div>
            {fieldError('detailed_description')}
          </div>

          {/* Key Responsibilities */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">Key Responsibilities *</label>
              <button
                type="button"
                onClick={() => setArrayItem('key_responsibilities', formData.key_responsibilities.length, { value: '' })}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-surface-container-high text-[10px] font-bold text-primary hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-sm">add</span> Add Responsibility
              </button>
            </div>
            {formData.key_responsibilities.map((resp, index) => (
              <div key={index} className="flex items-center gap-2 mt-2">
                <input
                  type="text"
                  value={resp}
                  onChange={(e) => setArrayItem('key_responsibilities', index, e.target.value)}
                  className={inputClass(errors.key_responsibilities)}
                  placeholder="e.g. Develop and maintain REST APIs"
                />
                <button
                  type="button"
                  onClick={() => removeArrayItem('key_responsibilities', index)}
                  className="text-rose-600 text-sm p-1 hover:bg-rose-50 rounded"
                >
                  <span className="material-symbols-outlined">delete</span>
                </button>
              </div>
            ))}
            {fieldError('key_responsibilities')}
          </div>

          {/* Day-to-Day Activities */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">Day-to-Day Activities</label>
              <button
                type="button"
                onClick={() => setArrayItem('day_to_day_activities', formData.day_to_day_activities.length, { value: '' })}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-surface-container-high text-[10px] font-bold text-primary hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-sm">add</span> Add Activity
              </button>
            </div>
            {formData.day_to_day_activities.map((activity, index) => (
              <div key={index} className="flex items-center gap-2 mt-2">
                <input
                  type="text"
                  value={activity}
                  onChange={(e) => setArrayItem('day_to_day_activities', index, e.target.value)}
                  className={inputClass()}
                  placeholder="e.g. Morning standup, code reviews, feature development"
                />
                <button
                  type="button"
                  onClick={() => removeArrayItem('day_to_day_activities', index)}
                  className="text-rose-600 text-sm p-1 hover:bg-rose-50 rounded"
                >
                  <span className="material-symbols-outlined">delete</span>
                </button>
              </div>
            ))}
          </div>

          {/* Role Expectations */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Role Expectations</label>
            <textarea
              rows={3}
              value={formData.role_expectations}
              onChange={(e) => setField('role_expectations', e.target.value)}
              className={inputClass()}
              placeholder="What is expected of the candidate in this role..."
            />
          </div>

          {/* Required Deliverables */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">Required Deliverables</label>
              <button
                type="button"
                onClick={() => setArrayItem('required_deliverables', formData.required_deliverables.length, { value: '' })}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-surface-container-high text-[10px] font-bold text-primary hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-sm">add</span> Add Deliverable
              </button>
            </div>
            {formData.required_deliverables.map((deliverable, index) => (
              <div key={index} className="flex items-center gap-2 mt-2">
                <input
                  type="text"
                  value={deliverable}
                  onChange={(e) => setArrayItem('required_deliverables', index, e.target.value)}
                  className={inputClass()}
                  placeholder="e.g. Monthly performance report, Weekly sprint demo"
                />
                <button
                  type="button"
                  onClick={() => removeArrayItem('required_deliverables', index)}
                  className="text-rose-600 text-sm p-1 hover:bg-rose-50 rounded"
                >
                  <span className="material-symbols-outlined">delete</span>
                </button>
              </div>
            ))}
          </div>

          {/* Reporting To */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Reporting To</label>
            <input
              type="text"
              value={formData.reporting_to}
              onChange={(e) => setField('reporting_to', e.target.value)}
              className={inputClass()}
              placeholder="e.g. Engineering Manager, Technical Lead, HR Manager"
            />
          </div>

          {/* Team / Project Information */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Team / Project Information</label>
            <textarea
              rows={3}
              value={formData.team_project_info}
              onChange={(e) => setField('team_project_info', e.target.value)}
              className={inputClass()}
              placeholder="Information about the team, projects, tech stack, etc."
            />
          </div>
        </div>
      </div>
    </section>
  );
}

// Step 3: Compensation & Location
function Step3({ formData, setField, errors, fieldError, inputClass }) {
  return (
    <section>
      <div>
        <SectionTitle
          icon="location_on"
          title="Compensation & Location"
          subtitle="Define where the role is based and the compensation structure."
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Location *</label>
            <LocationAutocomplete
              value={formData.location}
              onChange={(v) => setField('location', v)}
              placeholder="Type any city worldwide..."
            />
            {fieldError('location')}
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Work Arrangement</label>
            <CustomSelect value={formData.work_arrangement} onChange={(v) => setField('work_arrangement', v)} options={WORK_ARRANGEMENT_OPTIONS.filter((o) => o.value !== 'all')} bordered />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Seniority</label>
            <CustomSelect value={formData.seniority} onChange={(v) => setField('seniority', v)} options={SENIORITY_OPTIONS.filter((o) => o.value !== 'all')} bordered />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Min Years</label>
              <input type="number" min="0" value={formData.min_experience_years} onChange={(e) => setField('min_experience_years', e.target.value)} className={inputClass(errors.max_experience_years)} />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Max Years</label>
              <input type="number" min="0" value={formData.max_experience_years} onChange={(e) => setField('max_experience_years', e.target.value)} className={inputClass(errors.max_experience_years)} />
            </div>
            {fieldError('max_experience_years')}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Currency</label>
            <input type="text" maxLength={3} value={formData.salary_currency} onChange={(e) => setField('salary_currency', e.target.value.toUpperCase())} className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Period</label>
            <CustomSelect value={formData.salary_period} onChange={(v) => setField('salary_period', v)} options={SALARY_PERIOD_OPTIONS} bordered />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Min Value</label>
              <input type="number" min="0" value={formData.salary_min} onChange={(e) => setField('salary_min', e.target.value)} className={inputClass()} />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Max Value</label>
              <input type="number" min="0" value={formData.salary_max} onChange={(e) => setField('salary_max', e.target.value)} className={inputClass(errors.salary_max)} />
            </div>
            {fieldError('salary_max')}
          </div>
        </div>
      </div>
    </section>
  );
}

// Step 4: Skills & Qualifications
function Step4Qualifications({ formData, setField, setArrayItem, removeArrayItem, errors, fieldError, inputClass }) {
  return (
    <section>
      <div>
        <SectionTitle
          icon="school"
          title="Skills & Qualifications"
          subtitle="Define the educational qualifications, skills and experience candidates need. This feeds Jobify's AI matching engine."
        />
        <div className="space-y-5">
          {/* Education Requirements */}
          <div className="p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
            <div className="flex items-center justify-between mb-3">
              <SectionTitle icon="school" title="Education Requirements" subtitle="Define minimum education and field of study." />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Minimum Education *</label>
                <CustomSelect value={formData.min_education} onChange={(v) => setField('min_education', v)} placeholder="Select minimum education" options={EDUCATION_OPTIONS} error={!!errors.min_education} bordered />
                {fieldError('min_education')}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Field of Study</label>
                <input type="text" value={formData.field_of_study.join(', ')} onChange={(e) => setField('field_of_study', e.target.value.split(',').map(s => s.trim()).filter(Boolean))} className={inputClass()} placeholder="e.g. Computer Science, Software Engineering" />
                <p className="text-[10px] text-on-surface-variant mt-1">Comma-separated list</p>
              </div>
            </div>
          </div>

          {/* Experience Requirements */}
          <div className="p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
            <SectionTitle icon="timer" title="Experience Requirements" subtitle="Define minimum and maximum years of experience." />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Minimum Experience (years) *</label>
                <input type="number" min="0" value={formData.min_experience} onChange={(e) => setField('min_experience', e.target.value)} className={inputClass()} placeholder="e.g. 1" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Maximum Experience (years)</label>
                <input type="number" min="0" value={formData.max_experience} onChange={(e) => setField('max_experience', e.target.value)} className={inputClass()} placeholder="e.g. 5" />
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-xs text-on-surface-variant">
                  <input type="checkbox" checked={formData.relevant_experience_only} onChange={(e) => setField('relevant_experience_only', e.target.checked)} className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary/20" />
                  Relevant experience only
                </label>
              </div>
            </div>
          </div>

          {/* Required Skills */}
          <div className="p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
            <SectionTitle icon="psychology" title="Required Skills *" subtitle="Search and select required skills for AI matching." />
            <SkillSelector
              label="Required Skills"
              value={formData.required_skills}
              onChange={(skills) => setField('required_skills', skills)}
              placeholder="Search skills..."
              showProficiency
            />
            {fieldError('required_skills')}
          </div>

          {/* Preferred Skills */}
          <div className="p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
            <SectionTitle icon="star" title="Preferred Skills" subtitle="Nice-to-have skills that boost candidate matching." />
            <SkillSelector
              label="Preferred Skills"
              value={formData.preferred_skills}
              onChange={(skills) => setField('preferred_skills', skills)}
              placeholder="Search skills..."
              showProficiency
            />
          </div>

          {/* Certifications */}
          <div className="p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
            <div className="flex items-center justify-between mb-3">
              <SectionTitle icon="verified" title="Certifications" subtitle="Required or preferred certifications." />
              <button type="button" onClick={() => setArrayItem('certifications', formData.certifications.length, { ...EMPTY_CERTIFICATION })} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-surface-container-high text-[10px] font-bold text-primary hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-sm">add</span> Add Certification
              </button>
            </div>
            {formData.certifications.map((cert, index) => (
              <div key={index} className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2">
                <input type="text" value={cert.name} onChange={(e) => setArrayItem('certifications', index, { ...cert, name: e.target.value })} className={inputClass()} placeholder="e.g. AWS Certified Developer" />
                <input type="text" value={cert.issuing_organization} onChange={(e) => setArrayItem('certifications', index, { ...cert, issuing_organization: e.target.value })} className={inputClass()} placeholder="Issuing organization" />
                <input type="number" value={cert.year_obtained} onChange={(e) => setArrayItem('certifications', index, { ...cert, year_obtained: e.target.value })} className={inputClass()} placeholder="Year" />
                <button type="button" onClick={() => removeArrayItem('certifications', index)} className="text-rose-600 text-sm p-1 hover:bg-rose-50 rounded self-end">
                  <span className="material-symbols-outlined">delete</span>
                </button>
              </div>
            ))}
          </div>

          {/* Languages */}
          <div className="p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
            <div className="flex items-center justify-between mb-3">
              <SectionTitle icon="language" title="Languages Required" subtitle="Required languages and proficiency levels." />
              <button type="button" onClick={() => setArrayItem('languages', formData.languages.length, { ...EMPTY_LANGUAGE })} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-surface-container-high text-[10px] font-bold text-primary hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-sm">add</span> Add Language
              </button>
            </div>
            {formData.languages.map((lang, index) => (
              <div key={index} className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
                <input type="text" value={lang.language} onChange={(e) => setArrayItem('languages', index, { ...lang, language: e.target.value })} className={inputClass()} placeholder="e.g. English, Spanish" />
                <CustomSelect value={lang.proficiency} onChange={(v) => setArrayItem('languages', index, { ...lang, proficiency: v })} options={LANGUAGE_PROFICIENCY_OPTIONS} bordered />
                <button type="button" onClick={() => removeArrayItem('languages', index)} className="text-rose-600 text-sm p-1 hover:bg-rose-50 rounded md:col-span-2 justify-self-end">
                  <span className="material-symbols-outlined">delete</span>
                </button>
              </div>
            ))}
          </div>

          {/* Additional Qualifications */}
          <div className="p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
            <SectionTitle icon="note" title="Additional Qualifications" subtitle="Any other qualifications not covered above." />
            <textarea rows={3} value={formData.additional_qualifications} onChange={(e) => setField('additional_qualifications', e.target.value)} className={inputClass()} placeholder="Any other qualifications, soft skills, or special requirements..." />
          </div>
        </div>
      </div>
    </section>
  );
}

// Step 5: Skills & Requirements
function Step4({ formData, setField, errors, fieldError, inputClass }) {
  return (
    <section>
      <div>
        <SectionTitle
          icon="psychology"
          title="Skills & Requirements"
          subtitle="Must-have skills carry the strongest weight in talent matching; nice-to-haves add a smaller boost."
        />
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Must-have skills (comma or new line)</label>
            <textarea rows={2} value={formData.must_have_skills} onChange={(e) => setField('must_have_skills', e.target.value)} className={inputClass(errors.must_have_skills)} placeholder="Python, FastAPI, SQL" />
            {fieldError('must_have_skills')}
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Nice-to-have skills</label>
            <textarea rows={2} value={formData.nice_to_have_skills} onChange={(e) => setField('nice_to_have_skills', e.target.value)} className={inputClass()} placeholder="AWS, Kubernetes" />
          </div>
        </div>
      </div>
    </section>
  );
}

// Step 6: Application Deadline
function Step5({ formData, setField, errors, fieldError, inputClass }) {
  return (
    <section>
      <div>
        <SectionTitle
          icon="event"
          title="Application Deadline"
          subtitle="Set when applications close for this requisition."
        />
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Application Deadline</label>
            <input type="date" value={formData.application_deadline} onChange={(e) => setField('application_deadline', e.target.value)} className={inputClass()} />
            <p className="text-[10px] text-on-surface-variant mt-1">Shown on the candidate-facing role brief; applications close automatically at this date.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// Step 6: Hiring & Recruitment Details
function Step6Hiring({ formData, setField, setArrayItem, removeArrayItem, errors, fieldError, inputClass, teamMembers = [], currentUser = null }) {
  const currentUserName = currentUser?.name || currentUser?.full_name || currentUser?.email || '';
  
  const hiringManagerOptions = teamMembers.length > 0 
    ? teamMembers.map(m => ({ value: m.name || m.email, label: m.name || m.email }))
    : currentUserName 
      ? [{ value: currentUserName, label: `${currentUserName} (you)` }]
      : [{ value: '', label: 'No team members found' }];
  
  const recruiterOptions = teamMembers.length > 0 
    ? teamMembers.map(m => ({ value: m.name || m.email, label: m.name || m.email }))
    : currentUserName
      ? [{ value: currentUserName, label: `${currentUserName} (you)` }]
      : [{ value: '', label: 'No team members found' }];

  return (
    <section>
      <div>
        <SectionTitle
          icon="groups"
          title="Hiring & Recruitment Details"
          subtitle="Define internal hiring information to manage the recruitment process. These details are private and not visible to applicants."
        />

        {/* 1. Hiring Manager & Recruiter Responsible */}
        <div className="mb-6 p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
          <h3 className="font-bold text-sm text-on-surface mb-3">1. Hiring Team Assignment</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Hiring Manager *</label>
              <CustomSelect
                value={formData.hiring_manager}
                onChange={(v) => setField('hiring_manager', v)}
                placeholder="Select hiring manager"
                options={hiringManagerOptions}
                allowCustom={true}
                bordered
                error={!!errors.hiring_manager}
              />
              {fieldError('hiring_manager')}
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Recruiter Responsible *</label>
              <CustomSelect
                value={formData.recruiter_responsible}
                onChange={(v) => setField('recruiter_responsible', v)}
                placeholder="Select recruiter"
                options={recruiterOptions}
                allowCustom={true}
                bordered
                error={!!errors.recruiter_responsible}
              />
              {fieldError('recruiter_responsible')}
            </div>
          </div>
        </div>

        {/* 2. Location Details - Conditional based on Work Mode */}
        <div className="mb-6 p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
          <h3 className="font-bold text-sm text-on-surface mb-3">2. Location Details</h3>
          
          <div className="space-y-4">
            <h4 className="font-medium text-sm text-on-surface-variant">Office Location</h4>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Country *</label>
                <LocationAutocomplete
                  value={formData.work_country}
                  onChange={(v) => setField('work_country', v)}
                  placeholder="Type country..."
                  dropUp={true}
                />
                {fieldError('work_country')}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">State/Province *</label>
                <LocationAutocomplete
                  value={formData.work_state}
                  onChange={(v) => setField('work_state', v)}
                  placeholder="Type state/province..."
                  dropUp={true}
                />
                {fieldError('work_state')}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">City *</label>
                <LocationAutocomplete
                  value={formData.work_city}
                  onChange={(v) => setField('work_city', v)}
                  placeholder="Type city..."
                  dropUp={true}
                />
                {fieldError('work_city')}
              </div>
              <div className="md:col-span-4">
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Office Address</label>
                <input
                  type="text"
                  value={formData.office_address || ''}
                  onChange={(e) => setField('office_address', e.target.value)}
                  className={inputClass()}
                  placeholder="Street address, building, floor, etc."
                />
              </div>
            </div>
            
            <div className="mt-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Expected Office Attendance *</label>
              <input
                type="text"
                value={formData.office_attendance || ''}
                onChange={(e) => setField('office_attendance', e.target.value)}
                className={inputClass()}
                placeholder="e.g. 2 days per week, Tuesdays & Thursdays"
              />
              {fieldError('office_attendance')}
            </div>
          </div>
        </div>

        {/* 3. Interview Pipeline */}
        <div className="mb-6 p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
          <h3 className="font-bold text-sm text-on-surface mb-3">3. Interview Pipeline</h3>
          <p className="text-[11px] text-on-surface-variant mb-3">Define the selection stages. Drag to reorder, click to edit.</p>
          
          <div className="space-y-2" id="interview-pipeline-list" role="list">
            {formData.interview_pipeline_stages.map((stage, index) => (
              <div
                key={index}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', index);
                  e.currentTarget.classList.add('dragging');
                }}
                onDragEnd={(e) => {
                  e.currentTarget.classList.remove('dragging');
                  const fromIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
                  const container = e.currentTarget.parentNode;
                  const afterElement = getDragAfterElement(container, e.clientY);
                  let toIndex = Array.from(container.querySelectorAll('[draggable="true"]')).indexOf(e.currentTarget);
                  if (fromIndex !== toIndex) {
                    setFormData((prev) => ({
                      ...prev,
                      interview_pipeline_stages: reorderArray(prev.interview_pipeline_stages, fromIndex, toIndex),
                    }));
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  const afterElement = getDragAfterElement(e.currentTarget.parentNode, e.clientY);
                  const dragging = document.querySelector('.dragging');
                  if (afterElement == null) {
                    e.currentTarget.parentNode.appendChild(dragging);
                  } else {
                    e.currentTarget.parentNode.insertBefore(dragging, afterElement);
                  }
                }}
                className={`p-4 rounded-xl border border-surface-container-high bg-surface-container-low transition-all ${
                  index === formData.interview_pipeline_stages.length - 1 ? 'mb-0' : 'mb-3'
                }`}
                role="listitem"
                aria-label={`Stage ${index + 1}`}
              >
                {/* Header with drag handle, stage number, and remove button */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <span className="drag-handle text-on-surface-variant/50 hover:text-on-surface cursor-grab active:cursor-grabbing" role="button" tabIndex={0} aria-label="Drag to reorder">
                      <span className="material-symbols-outlined text-lg">drag_indicator</span>
                    </span>
                    <span className="text-xs font-bold text-primary bg-primary-container/10 px-2.5 py-1 rounded-full text-center min-w-[2.5rem]">{index + 1}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeArrayItem('interview_pipeline_stages', index)}
                    className="text-rose-600 hover:text-rose-700 p-2 rounded hover:bg-rose-50/50 transition-colors"
                    aria-label="Remove stage"
                  >
                    <span className="material-symbols-outlined text-sm">delete</span>
                  </button>
                </div>
                
                {/* Form fields in aligned grid - all labels with icons, inputs aligned */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  {/* Stage Name - 6 cols */}
                  <div className="md:col-span-6">
                    <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                      Stage Name
                    </label>
                    <input
                      type="text"
                      value={stage.name}
                      onChange={(e) => setArrayItem('interview_pipeline_stages', index, { name: e.target.value })}
                      className={inputClass()}
                      placeholder="e.g. Resume Screening, Technical Interview"
                    />
                  </div>
                  
                  {/* Type - 3 cols */}
                  <div className="md:col-span-3">
                    <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                      Type
                    </label>
                    <CustomSelect
                      value={stage.type}
                      onChange={(v) => setArrayItem('interview_pipeline_stages', index, { type: v })}
                      options={INTERVIEW_TYPE_OPTIONS}
                      bordered
                    />
                  </div>
                  
                  {/* Duration - 3 cols */}
                  <div className="md:col-span-3">
                    <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                      Duration (min)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="5"
                        step="5"
                        value={stage.duration_minutes}
                        onChange={(e) => setArrayItem('interview_pipeline_stages', index, { duration_minutes: e.target.value ? parseInt(e.target.value) : null })}
                        className={`${inputClass()} w-full max-w-[100px]`}
                        placeholder="30"
                      />
                      <span className="text-xs text-on-surface-variant">min</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          <button
            type="button"
            onClick={() => setField('interview_pipeline_stages', [...formData.interview_pipeline_stages, { ...EMPTY_STAGE }])}
            className="px-4 py-2 rounded-full border border-surface-container-high text-xs font-bold text-primary hover:bg-surface-container transition-colors"
          >
            + Add interview stage
          </button>
        </div>
      </div>
    </section>
  );
}

// Step 7: Screening & Evaluation
function Step7Screening({ formData, setField, setArrayItem, removeArrayItem, errors, fieldError, inputClass }) {
  const totalWeight = formData.evaluation_criteria.reduce((sum, c) => sum + (Number(c.weight) || 0), 0);
  const weightError = totalWeight !== 100;
  
  const handleCriteriaChange = (index, field, value) => {
    const updated = [...formData.evaluation_criteria];
    updated[index] = { ...updated[index], [field]: value };
    setField('evaluation_criteria', updated);
  };
  
  const addCriteria = () => {
    const updated = [...formData.evaluation_criteria, { name: '', weight: 0 }];
    setField('evaluation_criteria', updated);
  };
  
  const removeCriteria = (index) => {
    const updated = formData.evaluation_criteria.filter((_, i) => i !== index);
    setField('evaluation_criteria', updated);
  };

  return (
    <section>
      <div>
        <SectionTitle
          icon="psychology"
          title="Screening & Evaluation"
          subtitle="Configure how applicants will be evaluated. This is one of the most important steps to make Jobify 2.0 different from a conventional job portal."
        />

        {/* 1. Application Requirements */}
        <div className="mb-6 p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
          <h3 className="font-bold text-sm text-on-surface mb-3">1. Application Requirements</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.resume_required}
                  onChange={(e) => setField('resume_required', e.target.checked)}
                  className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary"
                />
                <span className="text-sm font-medium text-on-surface">Resume Required</span>
              </label>
            </div>
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.cover_letter_required}
                  onChange={(e) => setField('cover_letter_required', e.target.checked)}
                  className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary"
                />
                <span className="text-sm font-medium text-on-surface">Cover Letter Required</span>
              </label>
            </div>
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.portfolio_required}
                  onChange={(e) => setField('portfolio_required', e.target.checked)}
                  className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary"
                />
                <span className="text-sm font-medium text-on-surface">Portfolio Required</span>
              </label>
            </div>
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.auto_screening}
                  onChange={(e) => setField('auto_screening', e.target.checked)}
                  className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary"
                />
                <span className="text-sm font-medium text-on-surface">Auto-screening (AI)</span>
              </label>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Minimum Match Threshold</label>
              <input
                type="number"
                min="0"
                max="100"
                value={formData.min_match_threshold}
                onChange={(e) => setField('min_match_threshold', e.target.value ? parseInt(e.target.value) : null)}
                className={inputClass()}
                placeholder="e.g. 70"
              />
              <p className="text-[10px] text-on-surface-variant mt-1">Candidates below this match score will be flagged for review.</p>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Additional Documents</label>
              <input
                type="text"
                value={formData.additional_documents?.join(', ') || ''}
                onChange={(e) => setField('additional_documents', e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
                className={inputClass()}
                placeholder="Certificates, References, etc. (comma separated)"
              />
            </div>
          </div>
        </div>

        {/* 2. Screening Questions */}
        <div className="mb-6 p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
          <h3 className="font-bold text-sm text-on-surface mb-3">2. Screening Questions</h3>
          <p className="text-[11px] text-on-surface-variant mb-3">Add custom questions to screen candidates. Required questions with knockout answers are enforced.</p>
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
        </div>

        {/* 3. Candidate Evaluation Criteria */}
        <div className="mb-6 p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-bold text-sm text-on-surface">3. Candidate Evaluation Criteria</h3>
              {weightError && <span className="text-xs font-bold text-rose-600 bg-rose-50/50 px-2 py-0.5 rounded">Total: {totalWeight}% (must equal 100%)</span>}
            </div>
          </div>
        <p className="text-[11px] text-on-surface-variant mb-3">Define what matters for this position. Weights must total 100%.</p>
          {formData.evaluation_criteria.map((criteria, index) => (
            <div key={index} className="grid grid-cols-1 md:grid-cols-4 gap-3 p-3 rounded-xl border border-surface-container-high bg-surface-container-low mb-2">
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">Criteria Name</label>
                <input
                  type="text"
                  value={criteria.name}
                  onChange={(e) => handleCriteriaChange(index, 'name', e.target.value)}
                  className={inputClass()}
                  placeholder="e.g. Technical Skills"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">Weight %</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={criteria.weight}
                  onChange={(e) => handleCriteriaChange(index, 'weight', parseInt(e.target.value) || 0)}
                  className={`${inputClass()} w-full max-w-[80px]`}
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => removeCriteria(index)}
                  className="text-rose-600 hover:text-rose-700 text-xs font-bold px-2 py-1 rounded hover:bg-rose-50/50 transition-colors"
                  aria-label="Remove criteria"
                >
                  <span className="material-symbols-outlined text-sm">delete</span>
                </button>
              </div>
            </div>
          ))}
          {weightError && <p className="text-rose-600 text-xs mt-2">Weights must total exactly 100% before saving.</p>}
          <button
            type="button"
            onClick={addCriteria}
            className="px-4 py-2 rounded-full border border-surface-container-high text-xs font-bold text-primary hover:bg-surface-container transition-colors"
          >
            + Add criteria
          </button>
        </div>

        {/* 4. AI Screening Configuration */}
        <div className="mb-6 p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
          <h3 className="font-bold text-sm text-on-surface mb-3">4. AI Screening Configuration</h3>
          <p className="text-[11px] text-on-surface-variant mb-3">Enable AI-assisted screening. AI assists recruiters but does not automatically reject applicants.</p>
          <div className="space-y-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.ai_screening_enabled}
                onChange={(e) => setField('ai_screening_enabled', e.target.checked)}
                className="w-5 h-5 rounded border-surface-container-high text-primary focus:ring-primary"
              />
              <div>
                <span className="text-sm font-medium text-on-surface">Enable AI Screening</span>
                <p className="text-[10px] text-on-surface-variant">AI assists with screening but recruiters retain final decision authority.</p>
              </div>
            </label>
            {formData.ai_screening_enabled && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-7">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.ai_required_skills} onChange={(e) => setField('ai_required_skills', e.target.checked)} className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary" />
                  <span className="text-sm text-on-surface">Required skill matching</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.ai_experience_relevance} onChange={(e) => setField('ai_experience_relevance', e.target.checked)} className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary" />
                  <span className="text-sm text-on-surface">Experience relevance</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.ai_education_relevance} onChange={(e) => setField('ai_education_relevance', e.target.checked)} className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary" />
                  <span className="text-sm text-on-surface">Education relevance</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.ai_project_relevance} onChange={(e) => setField('ai_project_relevance', e.target.checked)} className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary" />
                  <span className="text-sm text-on-surface">Project relevance</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.ai_missing_qualifications} onChange={(e) => setField('ai_missing_qualifications', e.target.checked)} className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary" />
                  <span className="text-sm text-on-surface">Missing qualification identification</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.ai_evidence_summaries} onChange={(e) => setField('ai_evidence_summaries', e.target.checked)} className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary" />
                  <span className="text-sm text-on-surface">Evidence-based candidate summaries</span>
                </label>
              </div>
            )}
          </div>
        </div>

        {/* 5. Match Score Configuration */}
        <div className="mb-6 p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
          <h3 className="font-bold text-sm text-on-surface mb-3">5. Match Score Configuration</h3>
          <p className="text-[11px] text-on-surface-variant mb-3">Configure how different qualification levels contribute to the overall match score.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Required Qualifications Weight</label>
              <input
                type="number"
                min="0"
                max="100"
                value={formData.match_required_weight}
                onChange={(e) => setField('match_required_weight', parseInt(e.target.value) || 0)}
                className={inputClass()}
              />
              <p className="text-[10px] text-on-surface-variant mt-1">Must-have requirements</p>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Preferred Qualifications Weight</label>
              <input
                type="number"
                min="0"
                max="100"
                value={formData.match_preferred_weight}
                onChange={(e) => setField('match_preferred_weight', parseInt(e.target.value) || 0)}
                className={inputClass()}
              />
              <p className="text-[10px] text-on-surface-variant mt-1">Nice-to-have skills</p>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Supporting Qualifications Weight</label>
              <input
                type="number"
                min="0"
                max="100"
                value={formData.match_supporting_weight}
                onChange={(e) => setField('match_supporting_weight', parseInt(e.target.value) || 0)}
                className={inputClass()}
              />
              <p className="text-[10px] text-on-surface-variant mt-1">Supporting qualifications</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Step 8: Review & Publish
function Step8Review({ formData, setField, errors, fieldError, inputClass, loading }) {
  // Helper to format salary
  const formatSalary = () => {
    if (!formData.salary_min && !formData.salary_max) return 'Not specified';
    const min = formData.salary_min ? Number(formData.salary_min).toLocaleString() : '';
    const max = formData.salary_max ? Number(formData.salary_max).toLocaleString() : '';
    const currency = formData.salary_currency || 'INR';
    const period = formData.salary_period || 'annual';
    if (min && max) return `${currency} ${min} - ${max} / ${period}`;
    if (min) return `${currency} ${min}+ / ${period}`;
    if (max) return `Up to ${currency} ${max} / ${period}`;
    return 'Not specified';
  };

  // Helper to get work mode label
  const getWorkModeLabel = (mode) => {
    const modes = { onsite: 'On-site', remote: 'Remote', hybrid: 'Hybrid' };
    return modes[mode] || mode;
  };

  // Helper to get work schedule label
  const getWorkScheduleLabel = (schedule) => {
    const schedules = { regular: 'Regular / Fixed', flexible: 'Flexible', shift: 'Shift-Based', rotational: 'Rotational', weekend: 'Weekend-Based' };
    return schedules[schedule] || schedule;
  };

  // Helper to get hiring reason label
  const getHiringReasonLabel = (reason) => {
    const reasons = {
      new_position: 'New Position',
      replacement: 'Replacement',
      business_expansion: 'Business Expansion',
      project_requirement: 'Project Requirement',
      seasonal_hiring: 'Seasonal Hiring',
      other: 'Other'
    };
    return reasons[reason] || reason;
  };

  // Get interview pipeline stages for preview
  const pipelineStages = formData.interview_pipeline_stages || [];

  // Get screening questions for preview
  const screeningQuestions = formData.screening_questions || [];

  // Get evaluation criteria for preview
  const evaluationCriteria = formData.evaluation_criteria || [];

  // Get AI screening config for preview
  const aiConfig = {
    enabled: formData.ai_screening_enabled,
    required_skills: formData.ai_required_skills,
    experience_relevance: formData.ai_experience_relevance,
    education_relevance: formData.ai_education_relevance,
    project_relevance: formData.ai_project_relevance,
    missing_qualifications: formData.ai_missing_qualifications,
    evidence_summaries: formData.ai_evidence_summaries,
  };

  // Get match score config for preview
  const matchConfig = {
    required_weight: formData.match_required_weight,
    preferred_weight: formData.match_preferred_weight,
    supporting_weight: formData.match_supporting_weight,
  };

  return (
    <section>
      <div>
        <SectionTitle
          icon="preview"
          title="Review & Publish"
          subtitle="Review the complete requisition before publishing. Click Edit on any section to make changes."
        />

        {/* 1. Requisition Summary */}
        <div className="mb-6 p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
          <h3 className="font-bold text-sm text-on-surface mb-4 flex items-center justify-between">
            Requisition Summary
            <span className="text-xs text-on-surface-variant">Complete</span>
          </h3>
          <div className="space-y-4">
            {/* Basic Job Information */}
            <div className="p-3 rounded-lg bg-surface-container-high/30">
              <h4 className="font-bold text-sm text-primary mb-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">badge</span>
                Basic Job Information
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                <div><span className="text-on-surface-variant">Title:</span> <span className="font-medium">{formData.title || '—'}</span></div>
                <div><span className="text-on-surface-variant">Department:</span> <span className="font-medium">{formData.department || '—'}</span></div>
                <div><span className="text-on-surface-variant">Category:</span> <span className="font-medium">{formData.job_category || '—'}</span></div>
                <div><span className="text-on-surface-variant">Employment Type:</span> <span className="font-medium">{formData.job_type || '—'}</span></div>
                <div><span className="text-on-surface-variant">Experience Level:</span> <span className="font-medium">{formData.experience_level || '—'}</span></div>
                <div><span className="text-on-surface-variant">Openings:</span> <span className="font-medium">{formData.openings || 1}</span></div>
                <div><span className="text-on-surface-variant">Priority:</span> <span className="font-medium">{formData.job_priority || '—'}</span></div>
                <div><span className="text-on-surface-variant">Hiring Type:</span> <span className="font-medium">{formData.hiring_type || '—'}</span></div>
              </div>
            </div>

            {/* Job Description */}
            <div className="mb-6">
              <h4 className="font-bold text-sm text-on-surface mb-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-sm text-primary">description</span>
                Job Description & Responsibilities
              </h4>
              <div className="prose prose-sm max-w-none text-on-surface-variant">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{formData.detailed_description || '—'}</ReactMarkdown>
              </div>
              {(formData.key_responsibilities || []).filter(r => r?.trim()).length > 0 && (
                <div className="mt-4">
                  <h4 className="font-bold text-sm text-on-surface mb-2">Key Responsibilities</h4>
                  <ul className="list-disc list-inside space-y-1 text-sm text-on-surface-variant">
                    {formData.key_responsibilities.filter(r => r?.trim()).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Skills & Qualifications */}
            <div className="p-3 rounded-lg bg-surface-container-high/30">
              <h4 className="font-bold text-sm text-primary mb-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">school</span>
                Skills & Qualifications
              </h4>
              <div className="space-y-2 text-sm">
                <div><span className="text-on-surface-variant">Min Education:</span> <span className="font-medium">{formData.min_education || '—'}</span></div>
                <div><span className="text-on-surface-variant">Field of Study:</span> <span className="font-medium">{formData.field_of_study?.join(', ') || '—'}</span></div>
                <div><span className="text-on-surface-variant">Experience:</span> <span className="font-medium">{formData.min_experience || '—'} - {formData.max_experience || '—'} years</span></div>
                <div><span className="text-on-surface-variant">Required Skills:</span> <span className="font-medium">{formData.required_skills?.filter(s => s?.name?.trim()).length || 0} skills</span></div>
                <div><span className="text-on-surface-variant">Preferred Skills:</span> <span className="font-medium">{formData.preferred_skills?.filter(s => s?.name?.trim()).length || 0} skills</span></div>
              </div>
            </div>

            {/* Compensation & Benefits */}
            <div className="p-3 rounded-lg bg-surface-container-high/30">
              <h4 className="font-bold text-sm text-primary mb-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">attach_money</span>
                Compensation & Benefits
              </h4>
              <div className="space-y-2 text-sm">
                <div><span className="text-on-surface-variant">Salary Range:</span> <span className="font-medium">{formatSalary()}</span></div>
                <div><span className="text-on-surface-variant">Work Mode:</span> <span className="font-medium">{getWorkModeLabel(formData.work_mode)}</span></div>
                <div><span className="text-on-surface-variant">Work Schedule:</span> <span className="font-medium">{getWorkScheduleLabel(formData.work_schedule)}</span></div>
                <div><span className="text-on-surface-variant">Working Days:</span> <span className="font-medium">{formData.working_days?.join(', ') || '—'}</span></div>
                <div><span className="text-on-surface-variant">Working Hours:</span> <span className="font-medium">{formData.working_hours_start || '—'} - {formData.working_hours_end || '—'}</span></div>
                <div><span className="text-on-surface-variant">Timezone:</span> <span className="font-medium">{formData.timezone || '—'}</span></div>
                <div><span className="text-on-surface-variant">Relocation Support:</span> <span className="font-medium">{formData.relocation_support ? 'Yes' : 'No'}</span></div>
                <div><span className="text-on-surface-variant">Travel:</span> <span className="font-medium">{formData.travel_requirements || '—'}</span></div>
              </div>
            </div>

            {/* Work Location & Schedule */}
            <div className="p-3 rounded-lg bg-surface-container-high/30">
              <h4 className="font-bold text-sm text-primary mb-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">location_on</span>
                Work Location & Schedule
              </h4>
              <div className="space-y-2 text-sm">
                <div><span className="text-on-surface-variant">Work Mode:</span> <span className="font-medium">{getWorkModeLabel(formData.work_mode)}</span></div>
                <div><span className="text-on-surface-variant">Country:</span> <span className="font-medium">{formData.work_country || '—'}</span></div>
                <div><span className="text-on-surface-variant">State:</span> <span className="font-medium">{formData.work_state || '—'}</span></div>
                <div><span className="text-on-surface-variant">City:</span> <span className="font-medium">{formData.work_city || '—'}</span></div>
                <div><span className="text-on-surface-variant">Office Address:</span> <span className="font-medium">{formData.office_address || '—'}</span></div>
                <div><span className="text-on-surface-variant">Office Attendance:</span> <span className="font-medium">{formData.office_attendance || '—'}</span></div>
                <div><span className="text-on-surface-variant">Work Schedule:</span> <span className="font-medium">{getWorkScheduleLabel(formData.work_schedule)}</span></div>
                <div><span className="text-on-surface-variant">Working Days:</span> <span className="font-medium">{formData.working_days?.join(', ') || '—'}</span></div>
                <div><span className="text-on-surface-variant">Working Hours:</span> <span className="font-medium">{formData.working_hours_start || '—'} - {formData.working_hours_end || '—'}</span></div>
                <div><span className="text-on-surface-variant">Timezone:</span> <span className="font-medium">{formData.timezone || '—'}</span></div>
                <div><span className="text-on-surface-variant">Relocation:</span> <span className="font-medium">{formData.relocation_support ? 'Yes' : 'No'}</span></div>
                <div><span className="text-on-surface-variant">Travel:</span> <span className="font-medium">{formData.travel_requirements || '—'}</span></div>
              </div>
            </div>

            {/* Hiring & Recruitment */}
            <div className="p-3 rounded-lg bg-surface-container-high/30">
              <h4 className="font-bold text-sm text-primary mb-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">groups</span>
                Hiring & Recruitment
              </h4>
              <div className="space-y-2 text-sm">
                <div><span className="text-on-surface-variant">Hiring Manager:</span> <span className="font-medium">{formData.hiring_manager || '—'}</span></div>
                <div><span className="text-on-surface-variant">Recruiter:</span> <span className="font-medium">{formData.recruiter_responsible || '—'}</span></div>
                <div><span className="text-on-surface-variant">Application Deadline:</span> <span className="font-medium">{formData.application_deadline_none ? 'No fixed deadline' : (formData.application_deadline || '—')}</span></div>
                <div><span className="text-on-surface-variant">Expected Joining:</span> <span className="font-medium">{formData.expected_joining_date || '—'}</span></div>
                <div><span className="text-on-surface-variant">Target Hiring Date:</span> <span className="font-medium">{formData.target_hiring_date || '—'}</span></div>
                <div><span className="text-on-surface-variant">Vacancies:</span> <span className="font-medium">{formData.number_of_vacancies || 1}</span></div>
                <div><span className="text-on-surface-variant">Hiring Reason:</span> <span className="font-medium">{getHiringReasonLabel(formData.hiring_reason)}</span></div>
                <div><span className="text-on-surface-variant">Interview Pipeline:</span> <span className="font-medium">{formData.interview_pipeline_stages?.length || 0} stages</span></div>
              </div>
            </div>

            {/* Screening & Evaluation */}
            <div className="p-3 rounded-lg bg-surface-container-high/30">
              <h4 className="font-bold text-sm text-primary mb-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">psychology</span>
                Screening & Evaluation
              </h4>
              <div className="space-y-2 text-sm">
                <div><span className="text-on-surface-variant">Resume Required:</span> <span className="font-medium">{formData.resume_required ? 'Yes' : 'No'}</span></div>
                <div><span className="text-on-surface-variant">Cover Letter:</span> <span className="font-medium">{formData.cover_letter_required ? 'Yes' : 'No'}</span></div>
                <div><span className="text-on-surface-variant">Portfolio:</span> <span className="font-medium">{formData.portfolio_required ? 'Yes' : 'No'}</span></div>
                <div><span className="text-on-surface-variant">Auto-Screening:</span> <span className="font-medium">{formData.auto_screening ? 'Yes' : 'No'}</span></div>
                <div><span className="text-on-surface-variant">Min Match Threshold:</span> <span className="font-medium">{formData.min_match_threshold || '—'}%</span></div>
                <div><span className="text-on-surface-variant">Screening Questions:</span> <span className="font-medium">{formData.screening_questions?.filter(q => q?.question?.trim()).length || 0}</span></div>
                <div><span className="text-on-surface-variant">Evaluation Criteria:</span> <span className="font-medium">{formData.evaluation_criteria?.length || 0} criteria</span></div>
                <div><span className="text-on-surface-variant">AI Screening:</span> <span className="font-medium">{formData.ai_screening_enabled ? 'Enabled' : 'Disabled'}</span></div>
                <div><span className="text-on-surface-variant">Match Weights:</span> <span className="font-medium">Required {matchConfig.required_weight}% | Preferred {matchConfig.preferred_weight}% | Supporting {matchConfig.supporting_weight}%</span></div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Job Posting Preview */}
        <div className="mb-6 p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
          <h3 className="font-bold text-sm text-on-surface mb-4 flex items-center justify-between">
            Job Posting Preview
            <span className="text-xs text-on-surface-variant">As candidates will see it</span>
          </h3>
          <div className="p-4 rounded-xl border border-surface-container-high bg-surface-container-lowest overflow-y-auto">
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-start gap-4 p-4 bg-primary-container/10 rounded-xl">
                <div className="w-16 h-16 rounded-xl bg-primary text-on-primary flex items-center justify-center text-2xl font-bold">
                  {(formData.company_name || 'Company').charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-lg text-primary">{formData.title || 'Job Title'}</h4>
                  <p className="text-sm text-on-surface-variant">{formData.company_name || 'Company Name'}</p>
                  <div className="flex flex-wrap gap-3 mt-2 text-xs text-on-surface-variant">
                    <span className="flex items-center gap-1"><span className="material-symbols-outlined text-xs">location_on</span>{formData.work_city || 'Location'}</span>
                    <span className="flex items-center gap-1"><span className="material-symbols-outlined text-xs">schedule</span>{getWorkModeLabel(formData.work_mode)}</span>
                    <span className="flex items-center gap-1"><span className="material-symbols-outlined text-xs">attach_money</span>{formatSalary()}</span>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <h4 className="font-bold text-sm text-on-surface mb-2">About the Role</h4>
                <div className="prose prose-sm max-w-none text-on-surface-variant">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{formData.detailed_description || 'No description provided'}</ReactMarkdown>
                </div>
              </div>

              {/* Key Responsibilities */}
              {(formData.key_responsibilities || []).filter(r => r?.trim()).length > 0 && (
                <div>
                  <h4 className="font-bold text-sm text-on-surface mb-2">Key Responsibilities</h4>
                  <ul className="list-disc list-inside space-y-1 text-sm text-on-surface-variant">
                    {formData.key_responsibilities.filter(r => r?.trim()).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Required Skills */}
              {(formData.required_skills || []).filter(s => s?.name?.trim()).length > 0 && (
                <div>
                  <h4 className="font-bold text-sm text-on-surface mb-2">Required Skills</h4>
                  <div className="flex flex-wrap gap-2">
                    {formData.required_skills.filter(s => s?.name?.trim()).map((skill, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-medium">{skill.name}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Preferred Skills */}
              {(formData.preferred_skills || []).filter(s => s?.name?.trim()).length > 0 && (
                <div>
                  <h4 className="font-bold text-sm text-on-surface mb-2">Preferred Skills</h4>
                  <div className="flex flex-wrap gap-2">
                    {formData.preferred_skills.filter(s => s?.name?.trim()).map((skill, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-xs font-medium">{skill.name}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Benefits */}
              <div>
                <h4 className="font-bold text-sm text-on-surface mb-2">Benefits</h4>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-medium">Health Insurance</span>
                  <span className="px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-medium">Remote Work</span>
                  <span className="px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-medium">Learning Budget</span>
                  <span className="px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-medium">Paid Leave</span>
                </div>
              </div>

              {/* Application Deadline */}
              <div className="pt-4 border-t border-surface-container-high">
                <div className="flex items-center gap-2 text-sm">
                  <span className="material-symbols-outlined text-primary">event</span>
                  <span className="text-on-surface-variant">Application Deadline:</span>
                  <span className="font-medium text-primary">
                    {formData.application_deadline_none ? 'No fixed deadline' : (formData.application_deadline ? new Date(formData.application_deadline).toLocaleDateString() : 'Not set')}
                  </span>
                </div>
              </div>

              {/* Apply Button Preview */}
              <div className="pt-4">
                <button className="w-full px-6 py-3 rounded-xl bg-primary text-on-primary font-bold text-sm flex items-center justify-center gap-2">
                  <span className="material-symbols-outlined text-base">send</span>
                  Apply Now
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Publishing Options */}
        <div className="mb-6 p-4 rounded-xl border border-surface-container-high bg-surface-container-low">
          <h3 className="font-bold text-sm text-on-surface mb-4">Publishing Options</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={(event) => handleSubmit(event, 'draft')}
              className="p-4 rounded-xl border-2 border-surface-container-high bg-surface-container-low hover:border-primary/50 hover:bg-surface-container transition-all text-left h-full flex flex-col"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-surface-container-high text-on-surface-variant flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-lg">drafts</span>
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-sm text-on-surface">Save as Draft</h4>
                  <p className="text-[11px] text-on-surface-variant">Save without publishing. Only visible to you and your team.</p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={(event) => handleSubmit(event, 'pending_approval')}
              className="p-4 rounded-xl border-2 border-primary bg-primary-container/10 hover:bg-primary-container/20 transition-all text-left h-full flex flex-col"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-lg">pending</span>
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-sm text-on-surface">Save as Pending Approval</h4>
                  <p className="text-[11px] text-on-surface-variant">Submit for internal approval before publishing.</p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={(event) => handleSubmit(event, 'published')}
              className="p-4 rounded-xl border-2 border-primary bg-primary text-on-primary hover:bg-primary/90 transition-all text-left h-full flex flex-col"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-on-primary/10 text-on-primary flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-lg">publish</span>
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-sm text-on-primary">Publish Job</h4>
                  <p className="text-[11px] text-on-primary/80">Make the job live and start accepting applications.</p>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
