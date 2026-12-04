import React from "react";
import SearchableMultiSelect from "../SearchableMultiSelect";

const ROLES = ["Backend Developer","Frontend Developer","Data Analyst","Data Scientist","UI/UX Designer","Product Manager","DevOps Engineer","QA Engineer","Cybersecurity Analyst","Business Analyst","Marketing","Finance","Machine Learning Engineer","Cloud Architect","Mobile Developer","Site Reliability Engineer"];
const DEPARTMENTS = ["Engineering","Product","Design","Data","Marketing","Sales","HR","Finance","Operations"];
const SKILLS = ["Python","JavaScript","TypeScript","React","Node.js","SQL","PostgreSQL","MongoDB","AWS","Docker","Kubernetes","Git","REST APIs","GraphQL","HTML","CSS","Tailwind CSS","Figma","Machine Learning","Deep Learning","TensorFlow","PyTorch","Pandas","NumPy","Communication","Leadership","Agile","Scrum"];
const LOCATIONS = ["Bangalore, India","Mumbai, India","Delhi, India","Hyderabad, India","Chennai, India","Pune, India","Remote","London, UK","New York, US","Singapore","Dubai, UAE"];
const EMP_TYPES = ["Full-time","Part-time","Contract","Internship","Freelance"];
const WORK_MODES = ["On-site","Remote","Hybrid"];
const EXP_LEVELS = ["Internship","Fresher","1-3 years","3-5 years","5+ years"];

export default function EmployerHiringPreferences({ form, setForm }) {
  const toggle = (key, val) => {
    const cur = Array.isArray(form[key]) ? form[key] : [];
    const next = cur.includes(val) ? cur.filter(x=>x!==val) : [...cur, val];
    setForm({ ...form, [key]: next });
  };
  const arr = (k) => Array.isArray(form[k]) ? form[k] : [];
  return (
    <form onSubmit={(e)=>e.preventDefault()} className="space-y-6 max-w-full">
      <div className="text-center mb-4">
        <h3 className="font-headline-lg text-xl font-bold text-primary mb-1">Tell us what your company is hiring for</h3>
        <p className="text-sm text-on-surface-variant/70 max-w-2xl mx-auto">These preferences can be used later for recruiter recommendations and job-posting defaults.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <SearchableMultiSelect label="Roles" options={ROLES} selected={arr("hiring_roles")} onChange={(v)=>setForm({...form, hiring_roles: v})} />
        <SearchableMultiSelect label="Departments" options={DEPARTMENTS} selected={arr("hiring_departments")} onChange={(v)=>setForm({...form, hiring_departments: v})} />
        <SearchableMultiSelect label="Skills" options={SKILLS} selected={arr("hiring_skills")} onChange={(v)=>setForm({...form, hiring_skills: v})} />
        <SearchableMultiSelect label="Hiring locations" options={LOCATIONS} selected={arr("hiring_locations")} onChange={(v)=>setForm({...form, hiring_locations: v})} />
        <SearchableMultiSelect label="Preferred employment types" options={EMP_TYPES} selected={arr("hiring_employment_types")} onChange={(v)=>setForm({...form, hiring_employment_types: v})} />
        <SearchableMultiSelect label="Work modes" options={WORK_MODES} selected={arr("hiring_work_modes")} onChange={(v)=>setForm({...form, hiring_work_modes: v})} />
        <SearchableMultiSelect label="Typical experience levels" options={EXP_LEVELS} selected={arr("hiring_experience_levels")} onChange={(v)=>setForm({...form, hiring_experience_levels: v})} />
      </div>
    </form>
  );
}
