import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import api, { uploadsAPI, aiAPI } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import CustomSelect from "../../components/CustomSelect";
import EmployerRecruiterInfo from "../../components/Onboarding/EmployerRecruiterInfo";
import EmployerCompanyInfo from "../../components/Onboarding/EmployerCompanyInfo";
import EmployerCompanyProfile from "../../components/Onboarding/EmployerCompanyProfile";
import EmployerCompanyProfile2 from "../../components/Onboarding/EmployerCompanyProfile2";
import EmployerHiringPreferences from "../../components/Onboarding/EmployerHiringPreferences";
import EmployerHiringTeam from "../../components/Onboarding/EmployerHiringTeam";
import { getDefaultAvatarUrl } from "../../utils/avatar";

const ROLE_SUGGESTIONS = [
  "Software Developer",
  "Frontend Developer",
  "Backend Developer",
  "Full-Stack Developer",
  "Data Analyst",
  "Data Scientist",
  "UI/UX Designer",
  "Product Manager",
  "DevOps Engineer",
  "QA Engineer",
  "Cybersecurity Analyst",
  "Business Analyst",
  "Marketing",
  "Finance",
  "Machine Learning Engineer",
  "Cloud Architect",
  "Mobile Developer",
  "Site Reliability Engineer",
];
const SKILL_SUGGESTIONS = [
  "Python",
  "JavaScript",
  "TypeScript",
  "React",
  "Node.js",
  "Java",
  "C++",
  "C#",
  "Go",
  "Rust",
  "SQL",
  "PostgreSQL",
  "MongoDB",
  "AWS",
  "Azure",
  "GCP",
  "Docker",
  "Kubernetes",
  "Git",
  "Linux",
  "REST APIs",
  "GraphQL",
  "HTML",
  "CSS",
  "Tailwind CSS",
  "Next.js",
  "Vue.js",
  "Angular",
  "Django",
  "Flask",
  "FastAPI",
  "Spring Boot",
  ".NET",
  "Machine Learning",
  "Deep Learning",
  "NLP",
  "Data Analysis",
  "TensorFlow",
  "PyTorch",
  "Pandas",
  "NumPy",
  "Figma",
  "UI/UX Design",
  "Product Management",
  "Agile",
  "Scrum",
  "CI/CD",
  "Terraform",
  "System Design",
  "Microservices",
];

const SKILL_CATEGORIES = {
  "Technical Skills": [
    "Python",
    "JavaScript",
    "TypeScript",
    "React",
    "Node.js",
    "Java",
    "C++",
    "C#",
    "Go",
    "Rust",
    "SQL",
    "PostgreSQL",
    "MongoDB",
    "REST APIs",
    "GraphQL",
    "HTML",
    "CSS",
    "Tailwind CSS",
    "Next.js",
    "Vue.js",
    "Angular",
    "Django",
    "Flask",
    "FastAPI",
    "Spring Boot",
    ".NET",
    "Machine Learning",
    "Deep Learning",
    "NLP",
    "Data Analysis",
    "TensorFlow",
    "PyTorch",
    "Pandas",
    "NumPy",
  ],
  Tools: [
    "AWS",
    "Azure",
    "GCP",
    "Docker",
    "Kubernetes",
    "Git",
    "Linux",
    "Terraform",
    "CI/CD",
    "VS Code",
    "Figma",
    "Jira",
    "Postman",
    "Redis",
    "Elasticsearch",
  ],
  "Professional Skills": [
    "Communication",
    "Teamwork",
    "Leadership",
    "Problem Solving",
    "Critical Thinking",
    "Adaptability",
    "Time Management",
    "Mentoring",
    "Code Review",
    "Agile",
    "Scrum",
  ],
  "Industry Skills": [
    "Analytics",
    "Finance",
    "Design",
    "Marketing",
    "Product Management",
    "Sales",
    "Operations",
    "Healthcare",
    "EdTech",
    "FinTech",
    "E-commerce",
    "Cybersecurity",
  ],
};

const ALL_SKILLS = Object.values(SKILL_CATEGORIES).flat();

const ROLE_SKILL_MAP = {
  "Backend Developer": [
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
    "REST APIs",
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
  Marketing: [
    "Marketing",
    "Analytics",
    "SEO",
    "Content Strategy",
    "Social Media",
    "Google Ads",
    "Email Marketing",
  ],
  Finance: [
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

// Instant fallback skill suggestions based on target roles
const getInstantSkillSuggestions = (targetRoles, currentSkills) => {
  const suggested = new Set();
  const currentLower = currentSkills.map((s) => s.toLowerCase());
  targetRoles.forEach((role) => {
    Object.entries(ROLE_SKILL_MAP).forEach(([key, skills]) => {
      if (
        key.toLowerCase().includes(role.toLowerCase()) ||
        role.toLowerCase().includes(key.toLowerCase())
      ) {
        skills.forEach((s) => {
          if (!currentLower.includes(s.toLowerCase())) suggested.add(s);
        });
      }
    });
  });
  return Array.from(suggested).slice(0, 10);
};



const SEEKER_STEPS = [
  { id: "basics", label: "Account Basics", icon: "person" },
  { id: "career", label: "Career Profile", icon: "work" },
  { id: "details", label: "Education Details", icon: "school" },
  { id: "professional", label: "Professional Profile", icon: "badge" },
  { id: "skills", label: "Skills", icon: "psychology" },
  { id: "preferences_basic", label: "Job Preferences", icon: "tune" },
  {
    id: "preferences_advanced",
    label: "Advanced Preferences",
    icon: "settings",
  },
  { id: "work", label: "Work & Skills", icon: "work_history" },
  { id: "avatar", label: "Profile Picture", icon: "face" },
  { id: "review", label: "Review & Finish", icon: "check_circle" },
];

const EMPLOYER_STEPS = [
  { id: "employer_recruiter_info", label: "Recruiter Info", icon: "person" },
  { id: "employer_company_info", label: "Company Info", icon: "business" },
  { id: "employer_company_profile", label: "Company Profile", icon: "apartment" },
  { id: "employer_company_profile_2", label: "Company Presence", icon: "public" },
  { id: "employer_job_preferences", label: "Hiring Preferences", icon: "tune" },
  { id: "employer_hiring_team", label: "Hiring Team Setup", icon: "groups" },
  { id: "avatar", label: "Profile Picture", icon: "face" },
  { id: "review", label: "Review & Finish", icon: "check_circle" },
];

const fixedDropdownStyle = (anchor, estimatedHeight) => {
  if (!anchor) return {};
  const rect = anchor.getBoundingClientRect();
  const spaceBelow = window.innerHeight - rect.bottom;
  const spaceAbove = rect.top;
  const dropUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
  return {
    position: "fixed",
    left: Math.max(8, rect.left),
    width: rect.width,
    maxHeight: Math.max(120, Math.min(estimatedHeight, (dropUp ? spaceAbove : spaceBelow) - 12)),
    zIndex: 10050,
    ...(dropUp
      ? { bottom: window.innerHeight - rect.top + 6 }
      : { top: rect.bottom + 6 }),
  };
};

export default function OnboardingPage({ onComplete, user }) {
  const { showError, showSuccess } = useToast();
  const [stepIndex, setStepIndex] = useState(() => {
    const saved = localStorage.getItem("jobify_onboarding_step");
    return saved ? parseInt(saved, 10) : 0;
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [uniQuery, setUniQuery] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("jobify_onboarding_form") || "{}")
          .institution_name || ""
      );
    } catch {
      return "";
    }
  });
  const [uniSuggestions, setUniSuggestions] = useState([]);
  const [uniLoading, setUniLoading] = useState(false);
  const [uniOpen, setUniOpen] = useState(false);
  const [uniActive, setUniActive] = useState(-1);
  const uniDebounce = useRef(null);
  const uniWrapRef = useRef(null);
  const [skillInput, setSkillInput] = useState("");
  const [skillOpen, setSkillOpen] = useState(false);
  const [skillActive, setSkillActive] = useState(-1);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [aiSuggestions, setAiSuggestions] = useState(() => {
    try {
      const saved = localStorage.getItem("jobify_ai_suggestions");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [roleInput, setRoleInput] = useState("");
  const [roleOpen, setRoleOpen] = useState(false);
  const [roleActive, setRoleActive] = useState(-1);
  const [uniDropStyle, setUniDropStyle] = useState({});
  const [skillDropStyle, setSkillDropStyle] = useState({});
  const [roleDropStyle, setRoleDropStyle] = useState({});
  const roleWrapRef = useRef(null);
  const uniAnchorRef = useRef(null);
  const skillWrapRef = useRef(null);
  const skillListRef = useRef(null);

  useEffect(() => {
    localStorage.setItem("jobify_onboarding_step", String(stepIndex));
  }, [stepIndex]);

  useEffect(() => {
    localStorage.setItem(
      "jobify_ai_suggestions",
      JSON.stringify(aiSuggestions),
    );
  }, [aiSuggestions]);

   const currentUser =
     user ||
     (localStorage.getItem("jobify_user")
       ? JSON.parse(localStorage.getItem("jobify_user"))
       : null);
   const storedRole = localStorage.getItem("jobify_form_role");
   const effectiveRole = currentUser?.role || storedRole || "job_seeker";
   const isEmployer = effectiveRole === "employer";
  const STEPS = isEmployer ? EMPLOYER_STEPS : SEEKER_STEPS;

  const [form, setForm] = useState(() => {
    const saved = localStorage.getItem("jobify_onboarding_form");
       if (saved) {
         try {
           const parsed = JSON.parse(saved);
           if (Array.isArray(parsed.target_roles)) {
           } else parsed.target_roles = [];
           if (!Array.isArray(parsed.skills)) parsed.skills = [];
           if (!Array.isArray(parsed.hiring_team_members)) parsed.hiring_team_members = [];
           parsed.role = effectiveRole;
           return parsed;
         } catch {
        // fall through to currentUser default
      }
    }
    return {
      full_name: currentUser?.full_name || "",
      email: currentUser?.email || "",
       role: currentUser?.role || effectiveRole || (isEmployer ? "employer" : "job_seeker"),
      gender: currentUser?.gender || "",
      education: currentUser?.education || "",
      institution_name: currentUser?.institution_name || "",
      degree: currentUser?.degree || "",
      field_of_study: currentUser?.field_of_study || "",
      start_year: currentUser?.start_year || "",
      graduation_year: currentUser?.graduation_year || "",
      education_status: currentUser?.education_status || "",
      grade_cgpa_percentage: currentUser?.grade_cgpa_percentage || "",
      phone: currentUser?.phone || "",
      country_code: currentUser?.country_code || "+91",
      headline: currentUser?.headline || "",
      professional_summary: currentUser?.professional_summary || "",
      employment_status: currentUser?.employment_status || "",
      total_experience: currentUser?.total_experience || "",
      current_job_title: currentUser?.current_job_title || "",
      current_company: currentUser?.current_company || "",
      date_of_birth: currentUser?.date_of_birth || "",
      city: currentUser?.city || "",
      state: currentUser?.state || "",
      country: currentUser?.country || "",
      linkedin_url: currentUser?.linkedin_url || "",
      github_url: currentUser?.github_url || "",
      portfolio_url: currentUser?.portfolio_url || "",
      avatar_url: currentUser?.avatar_url || "",
      company_name: currentUser?.company_name || "",
      company_size: currentUser?.company_size || "",
      industry: currentUser?.industry || "",
      bio: currentUser?.bio || "",
      career_level: currentUser?.career_level || "",
      current_status: currentUser?.current_status || "",
      target_roles: Array.isArray(currentUser?.target_roles)
        ? currentUser.target_roles
        : [],
      career_summary: currentUser?.career_summary || "",
      experience_level: currentUser?.experience_level || "",
      skills: Array.isArray(currentUser?.skills)
        ? currentUser?.skills.join(", ")
        : "",
      location: currentUser?.location || "",
      experience: currentUser?.experience || "",
      // Experience & Projects
      experiences: Array.isArray(currentUser?.experiences)
        ? currentUser.experiences
        : [],
      experience_type: "",
      showExperienceForm: false,
      exp_title: "",
      exp_company: "",
      exp_location: "",
      exp_employment_type: "",
      exp_start_date: "",
      exp_end_date: "",
      exp_description: "",
      exp_skills: [],
      exp_skill_input: "",
      exp_github_url: "",
      exp_demo_url: "",
      // Job Preferences (job seeker only)
      preferred_job_types: [],
      preferred_work_modes: [],
      preferred_locations: [],
      open_to_relocation: false,
      salary_min: "",
      salary_max: "",
      salary_currency: "INR",
      salary_period: "annual",
      availability: "",
      search_entry_level_only: false,
      search_include_internships: false,
      search_show_remote: false,
      search_include_partial_matches: false,
      search_include_stretch: false,
      notify_new_jobs: true,
      notify_job_alerts: true,
      notify_app_updates: true,
      notify_interviews: true,
      notify_recruiter_messages: true,
      hiring_team_members: [],
    };
  });

  useEffect(() => {
    localStorage.setItem("jobify_onboarding_form", JSON.stringify(form));
  }, [form]);

  useEffect(() => {
    const onDoc = (e) => {
      if (uniWrapRef.current && !uniWrapRef.current.contains(e.target))
        setUniOpen(false);
      if (skillWrapRef.current && !skillWrapRef.current.contains(e.target))
        setSkillOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    if (!uniOpen) return undefined;
    const update = () => setUniDropStyle(fixedDropdownStyle(uniAnchorRef.current, 208));
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [uniOpen]);

  useEffect(() => {
    if (!skillOpen) return undefined;
    const update = () => setSkillDropStyle(fixedDropdownStyle(skillWrapRef.current, 288));
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [skillOpen]);

  useEffect(() => {
    if (!roleOpen) return undefined;
    const update = () => setRoleDropStyle(fixedDropdownStyle(roleWrapRef.current, 208));
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [roleOpen]);

  const roleList = form.target_roles || [];
  const addRole = (raw) => {
    const s = (raw || "").trim();
    if (!s) return;
    if (!roleList.some((x) => x.toLowerCase() === s.toLowerCase()))
      setForm({ ...form, target_roles: [...roleList, s] });
    setRoleInput("");
    setRoleActive(-1);
  };
  const removeRole = (s) =>
    setForm({ ...form, target_roles: roleList.filter((x) => x !== s) });
  const roleFiltered = ROLE_SUGGESTIONS.filter(
    (s) =>
      s.toLowerCase().includes(roleInput.toLowerCase()) &&
      !roleList.some((x) => x.toLowerCase() === s.toLowerCase()),
  ).slice(0, 8);

  // Normalize skills to array of {name, proficiency} objects
  const skillsArray = Array.isArray(form.skills)
    ? form.skills
    : form.skills
      ? String(form.skills)
          .split(",")
          .map((s) => ({ name: s.trim(), proficiency: "Intermediate" }))
          .filter((s) => s.name)
      : [];
  const skillList = skillsArray.map((s) => s.name);

  const ensureSkillsArray = (skills) => {
    if (Array.isArray(skills)) return skills;
    if (!skills) return [];
    return String(skills)
      .split(",")
      .map((s) => ({ name: s.trim(), proficiency: "Intermediate" }))
      .filter((s) => s.name);
  };

  // Skill search filtered
  const skillFiltered = ALL_SKILLS.filter(
    (s) =>
      s.toLowerCase().includes(skillInput.toLowerCase()) &&
      !skillList.some((x) => x.toLowerCase() === s.toLowerCase()),
  ).slice(0, 8);
  const categorySkills =
    selectedCategory === "All"
      ? ALL_SKILLS
      : SKILL_CATEGORIES[selectedCategory] || [];

  // Category-filtered skills for autocomplete
  const categoryFiltered = categorySkills
    .filter(
      (s) =>
        s.toLowerCase().includes(skillInput.toLowerCase()) &&
        !skillList.some((x) => x.toLowerCase() === s.toLowerCase()),
    )
    .slice(0, 8);

  // Total items in dropdown for keyboard navigation
  const dropdownItemCount =
    (aiSuggestions.length > 0 ? aiSuggestions.length + 1 : 0) +
    categoryFiltered.length +
    (categoryFiltered.length > 0 && skillFiltered.length > 0 ? 1 : 0) +
    skillFiltered.length;

  const onSkillKeyDown = (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (skillOpen && skillActive >= 0) {
        // Find the item at skillActive index
        let idx = 0;
        if (aiSuggestions.length > 0) {
          if (skillActive === 0) return; // Header
          if (skillActive <= aiSuggestions.length) {
            addSkillWithProficiency(aiSuggestions[skillActive - 1]);
            return;
          }
          idx = aiSuggestions.length + 1;
        }
        if (categoryFiltered.length > 0) {
          if (skillActive < idx + categoryFiltered.length) {
            addSkillWithProficiency(categoryFiltered[skillActive - idx]);
            return;
          }
          idx += categoryFiltered.length;
        }
        if (categoryFiltered.length > 0 && skillFiltered.length > 0) {
          if (skillActive === idx) return; // "All Skills" header
          idx += 1;
        }
        if (skillFiltered.length > 0) {
          if (skillActive < idx + skillFiltered.length) {
            addSkillWithProficiency(skillFiltered[skillActive - idx]);
            return;
          }
        }
      } else {
        addSkillWithProficiency(skillInput);
      }
    } else if (e.key === "Backspace" && !skillInput && skillsArray.length) {
      removeSkill(skillsArray.length - 1);
    } else if (e.key === "ArrowDown" && skillOpen && dropdownItemCount > 0) {
      e.preventDefault();
      setSkillActive((i) => (i + 1) % dropdownItemCount);
    } else if (e.key === "ArrowUp" && skillOpen && dropdownItemCount > 0) {
      e.preventDefault();
      setSkillActive((i) => (i <= 0 ? dropdownItemCount - 1 : i - 1));
    } else if (e.key === "Escape") {
      setSkillOpen(false);
      setSkillActive(-1);
    }
  };

  const addSkillWithProficiency = (name) => {
    const s = (name || "").trim();
    if (!s) return;
    if (!skillList.some((x) => x.toLowerCase() === s.toLowerCase())) {
      setForm((prev) => ({
        ...prev,
        skills: [
          ...ensureSkillsArray(prev.skills),
          { name: s, proficiency: "Intermediate" },
        ],
      }));
    }
  };
  const removeSkill = (idx) => {
    setForm((prev) => ({
      ...prev,
      skills: ensureSkillsArray(prev.skills).filter((_, i) => i !== idx),
    }));
  };

  const fetchAiSuggestions = async () => {
    if (!form.target_roles?.length && !skillsArray.length) return;

    // Show instant suggestions immediately (no loading state)
    const instantSkills = getInstantSkillSuggestions(
      form.target_roles || [],
      skillsArray.map((s) => s.name),
    );
    setAiSuggestions(instantSkills);
    if (instantSkills.length > 0) {
      showSuccess(
        `Showing ${instantSkills.length} suggestions based on your roles`,
      );
    }

    // Fire-and-forget AI request (optional enhancement, doesn't block UI)
    try {
      const res = await aiAPI.suggestSkills({
        target_roles: form.target_roles || [],
        current_skills: skillsArray.map((s) => s.name),
        experience_level: form.experience_level || form.experience || "",
        career_level: form.career_level || "",
      });

      const suggestions = res.data?.skills || res.data?.suggestions || [];
      if (suggestions.length > 0) {
        // Merge with instant, prioritizing AI suggestions, remove duplicates
        const currentLower = instantSkills.map((s) => s.toLowerCase());
        const merged = [...suggestions.slice(0, 10)];
        instantSkills.forEach((s) => {
          if (!currentLower.includes(s.toLowerCase())) merged.push(s);
        });
        setAiSuggestions(merged.slice(0, 10));
        showSuccess(`Enhanced with ${suggestions.length} AI suggestions!`);
      }
    } catch (err) {
      console.log("AI suggestions skipped:", err.message);
      // Keep instant suggestions silently
    }
  };

  const searchUniversities = (q) => {
    if (uniDebounce.current) clearTimeout(uniDebounce.current);
    if (!q || q.trim().length < 2) {
      setUniSuggestions([]);
      setUniActive(-1);
      setUniLoading(false);
      return;
    }
    setUniLoading(true);
    uniDebounce.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `http://universities.hipolabs.com/search?name=${encodeURIComponent(q.trim())}&limit=20`,
        );
        const data = await res.json();
        const names = Array.isArray(data)
          ? [...new Set(data.map((u) => u.name).filter(Boolean))]
          : [];
        setUniSuggestions(names);
        setUniActive(names.length > 0 ? 0 : -1);
      } catch {
        setUniSuggestions([]);
        setUniActive(-1);
      } finally {
        setUniLoading(false);
      }
    }, 300);
  };

  const onUniChange = (v) => {
    setUniQuery(v);
    setForm({ ...form, institution_name: "" });
    setUniActive(-1);
    setUniOpen(true);
    searchUniversities(v);
  };

  const pickUniversity = (name) => {
    setUniQuery(name);
    setForm({ ...form, institution_name: name });
    setUniOpen(false);
    setUniSuggestions([]);
    setUniActive(-1);
  };

  const onUniKeyDown = (e) => {
    if (!uniOpen || uniSuggestions.length === 0) {
      if (e.key === "ArrowDown" && uniSuggestions.length > 0) {
        setUniOpen(true);
        setUniActive(0);
        e.preventDefault();
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setUniActive((i) => (i + 1) % uniSuggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setUniActive((i) => (i <= 0 ? uniSuggestions.length - 1 : i - 1));
    } else if (e.key === "Enter") {
      if (uniActive >= 0 && uniSuggestions[uniActive]) {
        e.preventDefault();
        pickUniversity(uniSuggestions[uniActive]);
      }
    } else if (e.key === "Escape") {
      setUniOpen(false);
      setUniActive(-1);
    }
  };

  const [avatarFile, setAvatarFile] = useState(null);
  const [resumeFile, setResumeFile] = useState(null);

  const currentStep = STEPS[stepIndex];

  const validateStep = (step) => {
    const newErrors = {};
    if (step === "employer_recruiter_info") {
      if (!form.first_name || form.first_name.trim().length < 2)
        newErrors.first_name = "First name is required (min 2 chars).";
      if (!form.last_name || form.last_name.trim().length < 2)
        newErrors.last_name = "Last name is required (min 2 chars).";
      if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
        newErrors.email = "Valid work email is required.";
      if (!form.job_title) newErrors.job_title = "Job title is required.";
    }
    if (step === "employer_company_info") {
      if (!form.company_name || form.company_name.trim().length < 2)
        newErrors.company_name = "Company name is required.";
      if (!form.company_email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.company_email))
        newErrors.company_email = "Valid company email is required.";
      if (!form.company_phone || form.company_phone.trim().length < 7)
        newErrors.company_phone = "Valid company phone is required.";
      if (!form.industry || form.industry.trim().length === 0)
        newErrors.industry = "Industry is required.";
      if (!form.company_size) newErrors.company_size = "Company size is required.";
      if (!form.headquarters || form.headquarters.trim().length === 0)
        newErrors.headquarters = "Headquarters is required.";
      if (!form.company_type) newErrors.company_type = "Company type is required.";
    }
    if (step === "basics") {
      if (!form.full_name || form.full_name.trim().length < 2) {
        newErrors.full_name = "Full name is required (min 2 chars).";
      }
      if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
        newErrors.email = "Valid email is required.";
      }
      if (!form.gender) {
        newErrors.gender = "Gender is required.";
      }
      if (!form.phone || !/^\+?[0-9\s\-()]{7,20}$/.test(form.phone.trim())) {
        newErrors.phone = "Valid phone number is required.";
      }
      if (!form.city || form.city.trim().length === 0) {
        newErrors.city = "City is required.";
      }
      if (!form.state || form.state.trim().length === 0) {
        newErrors.state = "State is required.";
      }
      if (!form.country || form.country.trim().length === 0) {
        newErrors.country = "Country is required.";
      }
      if (
        form.role === "employer" &&
        (!form.company_name || form.company_name.trim().length === 0)
      ) {
        newErrors.company_name = "Company name is required for employers.";
      }
    }
    if (step === "career") {
      if (!form.career_level)
        newErrors.career_level = "Career level is required.";
      if (!form.target_roles || form.target_roles.length === 0)
        newErrors.target_roles = "Select at least one target role.";
      if (form.career_summary && form.career_summary.length > 500)
        newErrors.career_summary =
          "Career summary must be under 500 characters.";
      if (!form.experience_level)
        newErrors.experience_level = "Experience level is required.";
    }
    if (step === "details") {
      if (!form.institution_name || form.institution_name.trim().length === 0) {
        newErrors.institution_name = "Institution name is required.";
      }
      if (!form.degree) {
        newErrors.degree = "Degree is required.";
      }
      if (!form.field_of_study || form.field_of_study.trim().length === 0) {
        newErrors.field_of_study = "Field of study is required.";
      }
      if (!form.start_year) {
        newErrors.start_year = "Start year is required.";
      }
      if (!form.graduation_year) {
        newErrors.graduation_year = "Graduation year is required.";
      }
      if (!form.education_status) {
        newErrors.education_status = "Education status is required.";
      }
    }
    if (step === "professional") {
      if (!form.bio || form.bio.trim().length === 0) {
        newErrors.bio = "Professional bio is required.";
      }
      if (!form.headline || form.headline.trim().length === 0) {
        newErrors.headline = "Professional headline is required.";
      }
    }
    if (step === "preferences_basic") {
      if (form.role === "job_seeker") {
        // All fields optional for basic preferences
      }
    }
    if (step === "preferences_advanced") {
      // No required fields for advanced preferences - all optional
    }
    if (step === "work") {
      // Experience is optional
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
    let nextIndex = stepIndex + 1;
    // Skip preferences steps for employers
    if (
      nextIndex < STEPS.length &&
      (STEPS[nextIndex].id === "preferences_basic" ||
        STEPS[nextIndex].id === "preferences_advanced") &&
      form.role === "employer"
    ) {
      nextIndex += 2;
    }
    if (nextIndex < STEPS.length) {
      setStepIndex(nextIndex);
    }
  };

  const goPrev = () => {
    setErrors({});
    let prevIndex = stepIndex - 1;
    // Skip preferences steps for employers
    if (
      prevIndex >= 0 &&
      (STEPS[prevIndex].id === "preferences_basic" ||
        STEPS[prevIndex].id === "preferences_advanced") &&
      form.role === "employer"
    ) {
      prevIndex -= 2;
    }
    if (prevIndex >= 0) {
      setStepIndex(prevIndex);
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
      // skills is array of {name, proficiency} objects, extract names
      const skillsList = Array.isArray(form.skills)
        ? form.skills.map(s => s.name).filter(Boolean)
        : (form.skills ? String(form.skills).split(",").map(s => s.trim()).filter(s => s.length > 0) : []);

      // Generate consistent default avatar if no custom avatar uploaded
      const defaultAvatarUrl = avatarFile
        ? null
        : form.avatar_url ||
          getDefaultAvatarUrl({
            role: form.role,
            gender: form.gender,
            companyName: form.company_name,
          });

      const fullName =
        form.role === "employer"
          ? `${form.first_name || ""} ${form.last_name || ""}`.trim()
          : form.full_name.trim();

      await api.put("/api/v1/auth/profile", {
        full_name: fullName,
        gender: form.gender || undefined,
        education: form.education || undefined,
        phone: form.phone || undefined,
        country_code: form.country_code || undefined,
        headline: form.headline || undefined,
        professional_summary: form.professional_summary || undefined,
        employment_status: form.employment_status || undefined,
        total_experience:
          form.role === "job_seeker" ? form.experience || undefined : undefined,
        current_job_title: form.current_job_title || undefined,
        current_company: form.current_company || undefined,
        institution_name: form.institution_name || undefined,
        degree: form.degree || undefined,
        field_of_study: form.field_of_study || undefined,
        start_year: form.start_year || undefined,
        graduation_year: form.graduation_year || undefined,
        education_status: form.education_status || undefined,
        grade_cgpa_percentage: form.grade_cgpa_percentage || undefined,
        date_of_birth: form.date_of_birth || undefined,
        city: form.city || undefined,
        state: form.state || undefined,
        country: form.country || undefined,
        linkedin_url: form.linkedin_url || undefined,
        github_url: form.github_url || undefined,
        portfolio_url: form.portfolio_url || undefined,
        company_name:
          form.role === "employer" ? form.company_name.trim() : undefined,
        company_size:
          form.role === "employer"
            ? form.company_size.trim() || undefined
            : undefined,
        industry:
          form.role === "employer"
            ? form.industry.trim() || undefined
            : undefined,
        bio: form.bio.trim() || undefined,
        career_level: form.career_level || undefined,
        current_status: form.current_status || undefined,
        target_roles: (form.target_roles || []).length
          ? form.target_roles
          : undefined,
        career_summary: form.career_summary.trim() || undefined,
        experience_level: form.experience_level || undefined,
        skills: skillsList,
        location: form.location.trim() || undefined,
        avatar_url: defaultAvatarUrl,
        onboarding_complete: true,
      });

      if (avatarFile) {
        try {
          const avatarRes = await uploadsAPI.uploadAvatar(avatarFile);
          await api.put("/api/v1/auth/profile", {
            avatar_url: avatarRes.data.avatar_url,
          });
        } catch (avatarErr) {
          console.warn(
            "Avatar upload failed, continuing without avatar:",
            avatarErr,
          );
        }
      }

      if (resumeFile) {
        try {
          const resumeRes = await uploadsAPI.uploadResume(resumeFile);
          await api.put("/api/v1/auth/profile", {
            resume_url: resumeRes.data.resume_url,
          });
        } catch (resumeErr) {
          console.warn(
            "Resume upload failed, continuing without resume:",
            resumeErr,
          );
        }
      }

      const updatedUser = await api.get("/api/v1/auth/me");
      const userData = updatedUser.data;
      localStorage.setItem("jobify_user", JSON.stringify(userData));

      showSuccess("Profile onboarding complete!");
      localStorage.removeItem("jobify_onboarding_step");
      localStorage.removeItem("jobify_onboarding_form");
      if (onComplete) {
        onComplete(userData);
      }
    } catch (err) {
      const msg =
        err.response?.data?.detail || "Onboarding failed. Please try again.";
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  const progress = ((stepIndex + 1) / STEPS.length) * 100;
  const isCompleted = (step) => stepIndex > step;
  const isCurrent = (step) => stepIndex === step;

  const welcome = isEmployer
    ? {
        headline: "Set up your company",
        icon: "business_center",
        accent: "text-on-primary",
      }
      : {
        headline: "Set up your talent profile",
        icon: "person",
        accent: "text-on-primary",
      };

  return (
    <div className="w-full h-auto lg:h-screen bg-background px-4 sm:px-6 lg:px-8 py-6 overflow-x-hidden lg:overflow-x-hidden lg:overflow-y-auto">
      <div className="w-[80vw] max-w-[1200px] mx-auto flex flex-col max-w-full lg:h-full overflow-x-hidden">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 shrink-0 rounded-2xl bg-primary-container flex items-center justify-center shadow-lg">
              <span className="material-symbols-outlined text-primary text-lg">
                {welcome.icon}
              </span>
            </div>
            <div className="min-w-0">
              <h1 className="font-headline-lg text-xl sm:text-2xl font-bold text-primary">
                {welcome.headline}
              </h1>
            </div>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="mb-6 w-full">
          <div className="hidden sm:flex justify-between mb-2">
            {STEPS.map((step, idx) => (
              <div
                key={step.id}
                className="flex flex-col items-center gap-1 relative z-10 flex-1 min-w-0"
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 border-2 ${
                    isCompleted(idx)
                      ? "bg-secondary-container border-secondary-container text-on-secondary-fixed"
                      : isCurrent(idx)
                        ? "bg-primary border-primary text-on-primary-container"
                        : "bg-surface-container-low border-surface-container-high text-on-surface-variant"
                  }`}
                >
                  {isCompleted(idx) ? (
                    <span className="material-symbols-outlined text-[12px]">
                      check
                    </span>
                  ) : (
                    <span className="text-xs font-bold">{idx + 1}</span>
                  )}
                </div>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider text-center leading-tight px-1 ${
                    isCompleted(idx)
                      ? "text-secondary-container"
                      : isCurrent(idx)
                        ? "text-primary"
                        : "text-on-surface-variant/50"
                  }`}
                >
                  {step.label}
                </span>
                {idx < STEPS.length - 1 && (
                  <div
                    className={`absolute top-4 left-1/2 w-full h-[2px] -z-10 ${
                      idx < stepIndex
                        ? "bg-secondary-container"
                        : "bg-surface-container-low"
                    }`}
              />
            )}
              </div>
            ))}
          </div>
          <div className="flex sm:hidden items-center gap-2 mb-2 overflow-x-auto pb-1">
            {STEPS.map((step, idx) => (
              <div
                key={step.id}
                className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-[10px] font-bold border-2 ${
                  isCompleted(idx)
                    ? "bg-secondary-container border-secondary-container text-on-secondary-fixed"
                    : isCurrent(idx)
                      ? "bg-primary border-primary text-on-primary-container"
                      : "bg-surface-container-low border-surface-container-high text-on-surface-variant"
                }`}
              >
                {isCompleted(idx) ? (
                  <span className="material-symbols-outlined text-[12px]">
                    check
                  </span>
                ) : (
                  idx + 1
                )}
              </div>
            ))}
          </div>
          <div className="w-full bg-surface-container-low rounded-full h-1.5 overflow-hidden mt-2">
            <div
              className={`bg-secondary-container h-full rounded-full transition-all duration-500`}
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-on-surface-variant mt-1">
            <span>
              Step {stepIndex + 1} of {STEPS.length}
            </span>
            <span className="text-right">{currentStep.label}</span>
          </div>
        </div>

        {/* Step Content Card */}
        <div className="bg-surface-container-lowest rounded-3xl border border-surface-container-high/80 shadow-md min-h-0 animate-fadeIn mb-6 flex flex-col lg:flex-1 w-full min-w-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto py-4 sm:py-6 md:py-8 pl-4 sm:pl-6 md:pl-8 pr-3 sm:pr-4 md:pr-6 my-1.5 sm:my-2 mr-1.5 sm:mr-2 flex flex-col [scrollbar-gutter:stable]">
           {/* STEP: EMPLOYER RECRUITER INFO */}
           {currentStep.id === "employer_recruiter_info" && (
             <EmployerRecruiterInfo
               form={form}
               setForm={setForm}
               errors={errors}
                onAvatarChange={setAvatarFile}
              />
            )}
            {currentStep.id === "employer_company_info" && (
              <EmployerCompanyInfo form={form} setForm={setForm} errors={errors} />
            )}
            {currentStep.id === "employer_company_profile" && (
              <EmployerCompanyProfile form={form} setForm={setForm} />
            )}
            {currentStep.id === "employer_company_profile_2" && (
              <EmployerCompanyProfile2 form={form} setForm={setForm} />
            )}
            {currentStep.id === "employer_job_preferences" && (
              <EmployerHiringPreferences form={form} setForm={setForm} />
            )}
            {currentStep.id === "employer_hiring_team" && (
              <EmployerHiringTeam form={form} setForm={setForm} />
            )}

          {/* STEP 1: ACCOUNT BASICS */}
          {currentStep.id === "basics" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                goNext();
              }}
              className="space-y-3 max-w-full"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={form.full_name}
                    onChange={(e) =>
                      setForm({ ...form, full_name: e.target.value })
                    }
                    placeholder="e.g. Annie Chen"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.full_name ? "border-rose-500 bg-rose-50/50" : "border-surface-container-high"}`}
                  />
                  {errors.full_name && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.full_name}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Work Email *
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="e.g. annie@vercel.com"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.email ? "border-rose-500 bg-rose-50/50" : "border-surface-container-high"}`}
                  />
                  {errors.email && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Gender *
                  </label>
                  <CustomSelect
                    value={form.gender}
                    onChange={(v) => setForm({ ...form, gender: v })}
                    placeholder="Select gender"
                    error={!!errors.gender}
                    bordered
                    options={[
                      { value: "", label: "Select gender" },
                      { value: "male", label: "Male" },
                      { value: "female", label: "Female" },
                      { value: "non_binary", label: "Non-binary" },
                      { value: "other", label: "Other" },
                    ]}
                  />
                  {errors.gender && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.gender}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Phone *
                  </label>
                  <div className="flex gap-2">
                    <CustomSelect
                      value={form.country_code}
                      onChange={(v) => setForm({ ...form, country_code: v })}
                      placeholder="Code"
                      options={[
                        { value: "+1", label: "+1 US" },
                        { value: "+44", label: "+44 UK" },
                        { value: "+91", label: "+91 IN" },
                        { value: "+61", label: "+61 AU" },
                        { value: "+81", label: "+81 JP" },
                        { value: "+49", label: "+49 DE" },
                        { value: "+33", label: "+33 FR" },
                        { value: "+86", label: "+86 CN" },
                      ]}
                      className="w-28"
                      bordered
                    />
                    <input
                      type="tel"
                      required
                      value={form.phone}
                      onChange={(e) =>
                        setForm({ ...form, phone: e.target.value })
                      }
                      placeholder="9825833669"
                      className={`flex-1 px-4 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.phone ? "border-rose-500 bg-rose-50/50" : "border-surface-container-high bg-surface-container-low"}`}
                    />
                  </div>
                  {errors.phone && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Current City *
                  </label>
                    <CustomSelect
                      value={form.city}
                      onChange={(c) => {
                        const map = {
                          Ahmedabad: ["Gujarat", "India"],
                          Mumbai: ["Maharashtra", "India"],
                          Delhi: ["Delhi", "India"],
                          Bangalore: ["Karnataka", "India"],
                          Nagpur: ["Maharashtra", "India"],
                          Pune: ["Maharashtra", "India"],
                          Chennai: ["Tamil Nadu", "India"],
                          Kolkata: ["West Bengal", "India"],
                          Hyderabad: ["Telangana", "India"],
                          London: ["England", "United Kingdom"],
                          "New York": ["New York", "United States"],
                          Toronto: ["Ontario", "Canada"],
                          Sydney: ["New South Wales", "Australia"],
                          Tokyo: ["Tokyo", "Japan"],
                          Berlin: ["Berlin", "Germany"],
                          Paris: ["Ile-de-France", "France"],
                        };
                        const [s, co] = map[c] || ["", ""];
                        setForm({
                          ...form,
                          city: c,
                          state: s || form.state,
                          country: co || form.country,
                        });
                      }}
                      placeholder="Select city"
                      options={[
                        { value: "", label: "Select city" },
                        { value: "Ahmedabad", label: "Ahmedabad" },
                        { value: "Mumbai", label: "Mumbai" },
                        { value: "Delhi", label: "Delhi" },
                        { value: "Bangalore", label: "Bangalore" },
                        { value: "Nagpur", label: "Nagpur" },
                        { value: "Pune", label: "Pune" },
                        { value: "Chennai", label: "Chennai" },
                        { value: "Kolkata", label: "Kolkata" },
                        { value: "Hyderabad", label: "Hyderabad" },
                        { value: "London", label: "London" },
                        { value: "New York", label: "New York" },
                        { value: "Toronto", label: "Toronto" },
                        { value: "Sydney", label: "Sydney" },
                        { value: "Tokyo", label: "Tokyo" },
                        { value: "Berlin", label: "Berlin" },
                        { value: "Paris", label: "Paris" },
                      ]}
                      error={!!errors.city}
                      bordered
                    />
                  {errors.city && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.city}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    State *
                  </label>
                  <CustomSelect
                    value={form.state}
                    onChange={(v) => setForm({ ...form, state: v })}
                    placeholder="Select state"
                    options={[
                      { value: "", label: "Select state" },
                      { value: "Gujarat", label: "Gujarat" },
                      { value: "Maharashtra", label: "Maharashtra" },
                      { value: "Delhi", label: "Delhi" },
                      { value: "Karnataka", label: "Karnataka" },
                    ]}
                    error={!!errors.state}
                    bordered
                  />
                  {errors.state && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.state}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Country *
                  </label>
                  <CustomSelect
                    value={form.country}
                    onChange={(v) => setForm({ ...form, country: v })}
                    placeholder="Select country"
                    options={[
                      { value: "", label: "Select country" },
                      { value: "India", label: "India" },
                      { value: "United States", label: "United States" },
                      { value: "United Kingdom", label: "United Kingdom" },
                      { value: "Canada", label: "Canada" },
                    ]}
                    error={!!errors.country}
                    bordered
                  />
                  {errors.country && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.country}
                    </p>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={form.date_of_birth}
                  onChange={(e) =>
                    setForm({ ...form, date_of_birth: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    LinkedIn URL
                  </label>
                  <input
                    type="url"
                    value={form.linkedin_url}
                    onChange={(e) =>
                      setForm({ ...form, linkedin_url: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    GitHub URL
                  </label>
                  <input
                    type="url"
                    value={form.github_url}
                    onChange={(e) =>
                      setForm({ ...form, github_url: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Portfolio URL
                  </label>
                  <input
                    type="url"
                    value={form.portfolio_url}
                    onChange={(e) =>
                      setForm({ ...form, portfolio_url: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high"
                  />
                </div>
              </div>

              {form.role === "employer" && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    value={form.company_name}
                    onChange={(e) =>
                      setForm({ ...form, company_name: e.target.value })
                    }
                    placeholder="e.g. Vercel Architecture Labs"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.company_name ? "border-rose-500 bg-rose-50/50" : "border-surface-container-high"}`}
                  />
                  {errors.company_name && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.company_name}
                    </p>
                  )}
                </div>
              )}
            </form>
          )}

          {/* STEP 2: CAREER PROFILE */}
          {currentStep.id === "career" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                goNext();
              }}
              className="space-y-3 max-w-full"
            >
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  Career Level *
                </label>
                <CustomSelect
                  value={form.career_level}
                  onChange={(v) => setForm({ ...form, career_level: v })}
                  placeholder="Select career level"
                  error={!!errors.career_level}
                  bordered
                  options={[
                    "Student",
                    "Fresher",
                    "Entry-Level Professional",
                    "Experienced Professional",
                    "Career Switcher",
                    "Returning to Work",
                  ].map((cl) => ({ value: cl, label: cl }))}
                />
                {errors.career_level && (
                  <p className="mt-1 text-[10px] text-rose-600 font-bold">
                    {errors.career_level}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Target Roles *
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {(form.target_roles || []).map((r) => (
                      <span
                        key={r}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-fixed text-xs font-bold"
                      >
                        {r}
                        <button
                          type="button"
                          onClick={() => removeRole(r)}
                          className="hover:text-rose-600"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div ref={roleWrapRef} className="relative">
                    <input
                      type="text"
                      value={roleInput}
                      onChange={(e) => {
                        setRoleInput(e.target.value);
                        setRoleOpen(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === ",") {
                          e.preventDefault();
                          if (
                            roleOpen &&
                            roleActive >= 0 &&
                            roleFiltered[roleActive]
                          )
                            addRole(roleFiltered[roleActive]);
                          else addRole(roleInput);
                        } else if (
                          e.key === "Backspace" &&
                          !roleInput &&
                          roleList.length
                        )
                          removeRole(roleList[roleList.length - 1]);
                        else if (
                          e.key === "ArrowDown" &&
                          roleOpen &&
                          roleFiltered.length
                        ) {
                          e.preventDefault();
                          setRoleActive((i) => (i + 1) % roleFiltered.length);
                        } else if (
                          e.key === "ArrowUp" &&
                          roleOpen &&
                          roleFiltered.length
                        ) {
                          e.preventDefault();
                          setRoleActive((i) =>
                            i <= 0 ? roleFiltered.length - 1 : i - 1,
                          );
                        } else if (e.key === "Escape") {
                          setRoleOpen(false);
                          setRoleActive(-1);
                        }
                      }}
                      onFocus={() => setRoleOpen(true)}
                      onBlur={() => setTimeout(() => setRoleOpen(false), 150)}
                      placeholder="Type or pick a role..."
                      className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high"
                    />
                    {roleOpen && roleFiltered.length > 0 && createPortal(
                      <div
                        style={roleDropStyle}
                        onMouseDown={(e) => e.stopPropagation()}
                        className="overflow-y-auto overscroll-contain p-1.5 max-h-52 bg-surface-container-lowest border border-surface-container-high rounded-2xl shadow-[0_12px_32px_-4px_rgba(20,48,34,0.18)] flex flex-wrap gap-1.5"
                      >
                        {roleFiltered.map((r, idx) => (
                          <button
                            type="button"
                            key={r}
                            onMouseDown={(e) => e.preventDefault()}
                            onMouseEnter={() => setRoleActive(idx)}
                            onClick={() => addRole(r)}
                            className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all ${idx === roleActive ? "bg-surface-container-low text-primary" : "bg-surface-container-low text-on-surface hover:bg-surface-container"}`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>,
                      document.body
                    )}
                  </div>
                  {errors.target_roles && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.target_roles}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Career Summary (optional)
                  </label>
                  <textarea
                    rows={5}
                    maxLength={500}
                    value={form.career_summary}
                    onChange={(e) =>
                      setForm({ ...form, career_summary: e.target.value })
                    }
                    placeholder="Briefly tell us about yourself..."
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high resize-none"
                  />
                  <p className="text-[10px] text-on-surface-variant mt-1">
                    {(form.career_summary || "").length}/500
                  </p>
                  {errors.career_summary && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.career_summary}
                    </p>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  Experience Level *
                </label>
                <CustomSelect
                  value={form.experience_level}
                  onChange={(v) => setForm({ ...form, experience_level: v })}
                  placeholder="Select experience"
                  error={!!errors.experience_level}
                  dropUp={true}
                  bordered
                  options={[
                    "No experience",
                    "Internship experience",
                    "Less than 1 year",
                    "1-2 years",
                    "3-5 years",
                    "5+ years",
                  ].map((e) => ({ value: e, label: e }))}
                />
                {errors.experience_level && (
                  <p className="mt-1 text-[10px] text-rose-600 font-bold">
                    {errors.experience_level}
                  </p>
                )}
              </div>
            </form>
          )}

          {/* STEP 2: EDUCATION DETAILS */}
          {currentStep.id === "details" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                goNext();
              }}
              className="space-y-3 max-w-full"
            >
              <div ref={uniWrapRef} className="w-full">
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  Institution Name *
                </label>
                <div ref={uniAnchorRef} className="relative">
                  <input
                    type="text"
                    value={uniQuery}
                    onChange={(e) => onUniChange(e.target.value)}
                    onFocus={() => {
                      if (uniSuggestions.length > 0) setUniOpen(true);
                    }}
                    onKeyDown={onUniKeyDown}
                    placeholder="Search university..."
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high ${errors.institution_name ? "border-rose-500 bg-rose-50/50" : ""}`}
                    role="combobox"
                    aria-expanded={uniOpen}
                    aria-autocomplete="list"
                  />
                  {uniLoading && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-on-surface-variant">
                      Searching…
                    </div>
                  )}
                  {uniOpen &&
                    (uniSuggestions.length > 0 ||
                      (!uniLoading && uniQuery.trim().length >= 2)) && createPortal(
                      <ul
                        style={uniDropStyle}
                        onMouseDown={(e) => e.stopPropagation()}
                        className="overflow-y-auto overscroll-contain max-h-52 bg-surface-container-lowest border border-surface-container-high rounded-2xl shadow-[0_12px_32px_-4px_rgba(20,48,34,0.18)] py-1.5"
                        role="listbox"
                      >
                        {uniSuggestions.map((name, idx) => (
                          <li
                            key={name}
                            role="option"
                            aria-selected={idx === uniActive}
                          >
                            <button
                              type="button"
                              onMouseEnter={() => setUniActive(idx)}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => pickUniversity(name)}
                              className={`w-full text-left px-3.5 py-2.5 text-xs font-medium transition-colors ${idx === uniActive ? "bg-surface-container-low text-primary" : "text-on-surface hover:bg-surface-container-low"}`}
                            >
                              {name}
                            </button>
                          </li>
                        ))}
                        {uniSuggestions.length === 0 &&
                          !uniLoading &&
                          uniQuery.trim().length >= 2 && (
                            <li className="px-3.5 py-2.5 text-xs text-on-surface-variant">
                              No universities found. Type a different name.
                            </li>
                          )}
                      </ul>,
                      document.body
                    )}
                </div>
                {errors.institution_name && (
                  <p className="mt-1 text-[10px] text-rose-600 font-bold">
                    {errors.institution_name}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Degree *
                  </label>
                  <CustomSelect
                    value={form.degree}
                    onChange={(v) => setForm({ ...form, degree: v })}
                    placeholder="Select degree"
                    error={!!errors.degree}
                    bordered
                    options={[
                      { value: "", label: "Select degree" },
                      { value: "High School", label: "High School" },
                      { value: "Associate Degree", label: "Associate Degree" },
                      {
                        value: "Bachelor's Degree",
                        label: "Bachelor's Degree",
                      },
                      { value: "Master's Degree", label: "Master's Degree" },
                      { value: "Doctorate", label: "Doctorate" },
                      { value: "Other", label: "Other" },
                    ]}
                  />
                  {errors.degree && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.degree}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Field of Study *
                  </label>
                  <CustomSelect
                    value={form.field_of_study}
                    onChange={(v) => setForm({ ...form, field_of_study: v })}
                    placeholder="Select field of study"
                    error={!!errors.field_of_study}
                    bordered
                    options={[
                      { value: "", label: "Select field of study" },
                      { value: "Computer Science", label: "Computer Science" },
                      {
                        value: "Information Technology",
                        label: "Information Technology",
                      },
                      {
                        value: "Software Engineering",
                        label: "Software Engineering",
                      },
                      { value: "Data Science", label: "Data Science" },
                      {
                        value: "Artificial Intelligence",
                        label: "Artificial Intelligence",
                      },
                      {
                        value: "Electrical Engineering",
                        label: "Electrical Engineering",
                      },
                      {
                        value: "Electronics Engineering",
                        label: "Electronics Engineering",
                      },
                      {
                        value: "Mechanical Engineering",
                        label: "Mechanical Engineering",
                      },
                      {
                        value: "Civil Engineering",
                        label: "Civil Engineering",
                      },
                      {
                        value: "Chemical Engineering",
                        label: "Chemical Engineering",
                      },
                      {
                        value: "Business Administration",
                        label: "Business Administration",
                      },
                      { value: "Finance", label: "Finance" },
                      { value: "Accounting", label: "Accounting" },
                      { value: "Economics", label: "Economics" },
                      { value: "Marketing", label: "Marketing" },
                      { value: "Management", label: "Management" },
                      { value: "Mathematics", label: "Mathematics" },
                      { value: "Statistics", label: "Statistics" },
                      { value: "Physics", label: "Physics" },
                      { value: "Chemistry", label: "Chemistry" },
                      { value: "Biology", label: "Biology" },
                      { value: "Biotechnology", label: "Biotechnology" },
                      { value: "Medicine", label: "Medicine" },
                      { value: "Nursing", label: "Nursing" },
                      { value: "Pharmacy", label: "Pharmacy" },
                      { value: "Law", label: "Law" },
                      { value: "Psychology", label: "Psychology" },
                      { value: "Education", label: "Education" },
                      { value: "Design", label: "Design" },
                      { value: "Communications", label: "Communications" },
                      {
                        value: "Political Science",
                        label: "Political Science",
                      },
                      { value: "Other", label: "Other" },
                    ]}
                  />
                  {errors.field_of_study && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.field_of_study}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Start Year *
                  </label>
                  <input
                    type="number"
                    value={form.start_year}
                    onChange={(e) =>
                      setForm({ ...form, start_year: e.target.value })
                    }
                    min="1900"
                    max={new Date().getFullYear()}
                    placeholder="e.g. 2020"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high ${errors.start_year ? "border-rose-500 bg-rose-50/50" : ""}`}
                  />
                  {errors.start_year && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.start_year}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Graduation Year *
                  </label>
                  <input
                    type="number"
                    value={form.graduation_year}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm({
                        ...form,
                        graduation_year: val,
                        education_status:
                          val && parseInt(val) > new Date().getFullYear()
                            ? "Pursuing"
                            : "Completed",
                      });
                    }}
                    min="1900"
                    max={new Date().getFullYear() + 10}
                    placeholder="e.g. 2024"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high ${errors.graduation_year ? "border-rose-500 bg-rose-50/50" : ""}`}
                  />
                  {errors.graduation_year && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.graduation_year}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Education Status *
                  </label>
                  <CustomSelect
                    value={form.education_status}
                    onChange={(v) => setForm({ ...form, education_status: v })}
                    placeholder="Select status"
                    error={!!errors.education_status}
                    bordered
                    options={[
                      { value: "", label: "Select status" },
                      { value: "Pursuing", label: "Pursuing" },
                      { value: "Completed", label: "Completed" },
                      { value: "Dropped Out", label: "Dropped Out" },
                      { value: "On Leave", label: "On Leave" },
                    ]}
                  />
                  {errors.education_status && (
                    <p className="mt-1 text-[10px] text-rose-600 font-bold">
                      {errors.education_status}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Grade / CGPA / Percentage
                  </label>
                  <input
                    type="text"
                    value={form.grade_cgpa_percentage}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        grade_cgpa_percentage: e.target.value,
                      })
                    }
                    placeholder="e.g. 8.5 CGPA or 85%"
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high"
                  />
                </div>
              </div>
            </form>
          )}

          {/* STEP 3: PROFESSIONAL INFO (PART 2) */}
          {currentStep.id === "professional" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                goNext();
              }}
              className="space-y-3 max-w-full"
            >
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  Professional Bio / About *
                </label>
                <textarea
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder={
                    isEmployer
                      ? "Describe your company, mission, and what you build..."
                      : "Describe your background, expertise, and career highlights..."
                  }
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.bio ? "border-rose-500 bg-rose-50/50" : "border-surface-container-high"}`}
                />
                {errors.bio && (
                  <p className="mt-1 text-[10px] text-rose-600 font-bold">
                    {errors.bio}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  Professional Headline *
                </label>
                <input
                  type="text"
                  value={form.headline}
                  onChange={(e) =>
                    setForm({ ...form, headline: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high"
                />
                {errors.headline && (
                  <p className="mt-1 text-[10px] text-rose-600 font-bold">
                    {errors.headline}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  Professional Summary
                </label>
                <textarea
                  rows={3}
                  value={form.professional_summary}
                  onChange={(e) =>
                    setForm({ ...form, professional_summary: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high"
                />
              </div>
            </form>
          )}

          {/* STEP 5: SKILLS */}
          {currentStep.id === "skills" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                goNext();
              }}
              className="w-full px-2 sm:px-4 h-full flex flex-col min-h-0 max-w-full"
            >
              <div className="mb-4 flex-shrink-0">
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  What skills do you bring?
                </label>
                <p className="text-[11px] text-on-surface-variant/60">
                  Search or browse categories below. This helps Jobify's AI
                  matching.
                </p>
              </div>

              {/* Selected Skills */}
              <div className="mb-4 flex-shrink-0">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    Your Skills
                  </label>
                  {skillsArray.length > 0 && (
                    <span className="text-xs text-on-surface-variant/60 bg-surface-container-high px-2 py-0.5 rounded-full">
                      {skillsArray.length} added
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1 min-h-[40px] p-1.5 bg-surface-container-lowest rounded-lg border border-surface-container-high/50">
                  {skillsArray.map((skill, idx) => (
                    <div
                      key={`${skill.name}-${idx}`}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-surface-container-low border border-surface-container-high shrink-0"
                    >
                      <span className="text-[11px] font-medium truncate max-w-[100px]">
                        {skill.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeSkill(idx)}
                        className="p-0 hover:bg-rose-50/50 rounded-full hover:text-rose-600 transition-colors"
                        aria-label={`Remove ${skill.name}`}
                      >
                        <span className="material-symbols-outlined text-[10px]">
                          close
                        </span>
                      </button>
                    </div>
                  ))}
                  {/* AI Suggestions - shown as clickable chips in Your Skills area (same style, different color) */}
                  {aiSuggestions.length > 0 &&
                    aiSuggestions.map(
                      (s, idx) =>
                        !skillsArray.some(
                          (sk) => sk.name.toLowerCase() === s.toLowerCase(),
                        ) && (
                          <div
                            key={`ai-suggest-${idx}-${s}`}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed border border-secondary-container/50 shrink-0"
                          >
                            <span className="text-[11px] font-medium truncate max-w-[100px] leading-none">
                              {s}
                            </span>
                            <button
                              type="button"
                              onClick={() => addSkillWithProficiency(s)}
                              className="w-5 h-5 flex items-center justify-center rounded-full p-0"
                              aria-label={`Add ${s}`}
                            >
                              <span className="material-symbols-outlined text-[13px]">
                                add
                              </span>
                            </button>
                          </div>
                        ),
                    )}
                  {!skillsArray.length && aiSuggestions.length === 0 && (
                    <p className="text-[12px] text-on-surface-variant/50 self-center w-full text-center py-4">
                      No skills added yet. Add from search or categories below.
                    </p>
                  )}
                </div>
              </div>

              {/* Add Skills - Unified Search with Category Filter */}
              <div className="space-y-3 flex-1 min-h-0 overflow-visible">
                {/* Category Filter Chips - Horizontal scroll on mobile, above search */}
                <div className="flex gap-1 overflow-x-auto pb-1 flex-shrink-0 scrollbar-hide">
                  {["All", ...Object.keys(SKILL_CATEGORIES)].map((cat) => {
                    const skillsInCat =
                      cat === "All" ? ALL_SKILLS : SKILL_CATEGORIES[cat];
                    const isActive = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all whitespace-nowrap flex items-center gap-1 shrink-0 ${
                          isActive
                            ? "bg-primary text-on-primary shadow-sm"
                            : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface border border-surface-container-high"
                        }`}
                      >
                        {cat === "All" ? "All" : cat}
                        <span
                          className={`text-[9px] px-1 py-0.5 rounded-full ${isActive ? "bg-on-primary/20" : "bg-surface-container-high text-on-surface-variant/60"}`}
                        >
                          {skillsInCat.length}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex-shrink-0">
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">
                    Search & Browse Skills
                  </label>
                  <div ref={skillWrapRef} className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant/40 pointer-events-none">
                      <span className="material-symbols-outlined text-base">
                        search
                      </span>
                    </span>
                    <input
                      type="text"
                      value={skillInput}
                      onChange={(e) => {
                        setSkillInput(e.target.value);
                        setSkillOpen(true);
                      }}
                      onKeyDown={onSkillKeyDown}
                      onFocus={() => setSkillOpen(true)}
                      onBlur={() => setTimeout(() => setSkillOpen(false), 150)}
                      placeholder="Search skills or select category..."
                      className="w-full pl-10 pr-44 py-3 rounded-xl border text-sm border-surface-container-high bg-surface-container-lowest focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
                      role="combobox"
                      aria-expanded={skillOpen}
                      aria-autocomplete="list"
                    />
                    {/* AI Suggestions Button - Integrated */}
                    <button
                      type="button"
                      onClick={fetchAiSuggestions}
                      disabled={
                        !form.target_roles?.length && !skillsArray.length
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed bg-primary/10 text-primary hover:bg-primary/20 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        auto_awesome
                      </span>
                      Get Suggestions
                    </button>
                    {skillOpen &&
                      (categoryFiltered.length > 0 ||
                        skillFiltered.length > 0 ||
                        aiSuggestions.length > 0) && createPortal(
                        <ul
                          ref={skillListRef}
                          role="listbox"
                          style={skillDropStyle}
                          onMouseDown={(e) => e.stopPropagation()}
                          className="overflow-y-auto overscroll-contain max-h-72 bg-surface-container-lowest border border-surface-container-high rounded-2xl shadow-[0_12px_32px_-4px_rgba(20,48,34,0.18)] py-1.5"
                        >
                          {aiSuggestions.length > 0 && (
                            <>
                              <li className="px-3 py-1 border-b border-surface-container-high/50 text-[11px] text-on-secondary-fixed/80 uppercase tracking-wider bg-secondary-container/50">
                                AI Suggestions (Gemini)
                              </li>
                              {aiSuggestions.map((s, idx) => (
                                <li key={`ai-${idx}-${s}`}>
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onMouseEnter={() => setSkillActive(idx + 1)}
                                    onClick={() => addSkillWithProficiency(s)}
                                    className={`w-full text-left px-3.5 py-2.5 text-xs font-medium border-b last:border-0 border-surface-container-high/50 transition-colors ${idx + 1 === skillActive ? "bg-surface-container-low text-primary" : "text-on-surface hover:bg-surface-container-low"}`}
                                  >
                                    <span className="material-symbols-outlined text-[13px] inline-block mr-2 align-middle text-on-secondary-fixed">
                                      add
                                    </span>
                                    {s}
                                  </button>
                                </li>
                              ))}
                              {(categoryFiltered.length > 0 ||
                                skillFiltered.length > 0) && (
                                <li className="px-3 py-1 border-b border-surface-container-high/50 text-[11px] text-on-surface-variant/60 uppercase tracking-wider">
                                  Skills
                                </li>
                              )}
                            </>
                          )}
                          {categoryFiltered.length > 0 &&
                            categoryFiltered.map((s, idx) => {
                              const itemIndex =
                                (aiSuggestions.length > 0
                                  ? aiSuggestions.length + 1
                                  : 0) + idx;
                              return (
                                <li key={`cat-${selectedCategory}-${idx}-${s}`}>
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onMouseEnter={() =>
                                      setSkillActive(itemIndex)
                                    }
                                    onClick={() => addSkillWithProficiency(s)}
                                    className={`w-full text-left px-3.5 py-2.5 text-xs font-medium border-b last:border-0 border-surface-container-high/50 transition-colors ${itemIndex === skillActive ? "bg-surface-container-low text-primary" : "text-on-surface hover:bg-surface-container-low"}`}
                                  >
                                    <span className="material-symbols-outlined text-[13px] inline-block mr-2 align-middle text-on-surface-variant/60">
                                      add
                                    </span>
                                    {s}
                                  </button>
                                </li>
                              );
                            })}
                          {categoryFiltered.length > 0 &&
                            skillFiltered.length > 0 && (
                              <li className="px-3 py-1 border-b border-surface-container-high/50 text-[11px] text-on-surface-variant/60 uppercase tracking-wider">
                                All Skills
                              </li>
                            )}
                          {skillFiltered.length > 0 &&
                            skillFiltered.map((s, idx) => {
                              const itemIndex =
                                (aiSuggestions.length > 0
                                  ? aiSuggestions.length + 1
                                  : 0) +
                                categoryFiltered.length +
                                (categoryFiltered.length > 0 &&
                                skillFiltered.length > 0
                                  ? 1
                                  : 0) +
                                idx;
                              return (
                                <li key={`all-${idx}-${s}`}>
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onMouseEnter={() =>
                                      setSkillActive(itemIndex)
                                    }
                                    onClick={() => addSkillWithProficiency(s)}
                                    className={`w-full text-left px-3.5 py-2.5 text-xs font-medium border-b last:border-0 border-surface-container-high/50 transition-colors ${itemIndex === skillActive ? "bg-surface-container-low text-primary" : "text-on-surface hover:bg-surface-container-low"}`}
                                  >
                                    <span className="material-symbols-outlined text-[13px] inline-block mr-2 align-middle text-on-surface-variant/60">
                                      add
                                    </span>
                                    {s}
                                  </button>
                                </li>
                              );
                            })}
                        </ul>,
                        document.body
                      )}
                  </div>
                </div>
              </div>
            </form>
          )}

           {/* STEP 6: BASIC JOB PREFERENCES (Job Seeker only) */}
           {form.role === "job_seeker" &&
             currentStep.id === "preferences_basic" && (
               <form
                 onSubmit={(e) => {
                   e.preventDefault();
                   goNext();
                 }}
                 className="space-y-6 overflow-hidden max-w-full"
               >
                {/* Page Header */}
                <div className="text-center mb-4">
                  <h3 className="font-headline-lg text-xl font-bold text-primary mb-1">
                    Job Preferences
                  </h3>
                  <p className="text-sm text-on-surface-variant/70 max-w-2xl mx-auto">
                    Customize your preferences so Jobify can recommend
                    opportunities that fit your goals.
                  </p>
                </div>

                {/* 7.1 Preferred Job Type & 7.2 Work Mode - Side by side on larger devices */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-w-0 overflow-hidden">
                  {/* 7.1 Preferred Job Type - Multi-select chips */}
                  <div className="min-w-0">
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">
                      Preferred Job Type
                    </label>
                    <p className="text-[11px] text-on-surface-variant/60 mb-2">
                      Select all that apply
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {[
                        "Full-time",
                        "Part-time",
                        "Internship",
                        "Contract",
                        "Freelance",
                        "Apprenticeship",
                      ].map((type) => {
                        const isSelected =
                          form.preferred_job_types?.includes(type);
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                preferred_job_types: isSelected
                                  ? form.preferred_job_types.filter(
                                      (t) => t !== type,
                                    )
                                  : [...(form.preferred_job_types || []), type],
                              })
                            }
                            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all border whitespace-nowrap shrink-0 ${
                              isSelected
                                ? "bg-primary text-on-primary border-primary shadow-sm"
                                : "bg-surface-container-low text-on-surface-variant border-surface-container-high hover:border-primary/50 hover:bg-surface-container"
                            }`}
                          >
                            {type}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 7.2 Work Mode - Multi-select */}
                  <div className="min-w-0">
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">
                      Work Mode
                    </label>
                    <p className="text-[11px] text-on-surface-variant/60 mb-2">
                      Select all that apply
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {["On-site", "Hybrid", "Remote"].map((mode) => {
                        const isSelected =
                          form.preferred_work_modes?.includes(mode);
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                preferred_work_modes: isSelected
                                  ? form.preferred_work_modes.filter(
                                      (m) => m !== mode,
                                    )
                                  : [
                                      ...(form.preferred_work_modes || []),
                                      mode,
                                    ],
                              })
                            }
                            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all border whitespace-nowrap shrink-0 ${
                              isSelected
                                ? "bg-primary text-on-primary border-primary shadow-sm"
                                : "bg-surface-container-low text-on-surface-variant border-surface-container-high hover:border-primary/50 hover:bg-surface-container"
                            }`}
                          >
                            {mode}
                          </button>
                        );
                       })}
                     </div>
                   </div>
                </div>

                {/* 7.3 Preferred Locations & 7.4 Availability - Side by side on larger devices */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-w-0 overflow-hidden">
                  {/* 7.3 Preferred Locations */}
                  <div className="min-w-0">
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">
                      Preferred Locations
                    </label>
                    <p className="text-[11px] text-on-surface-variant/60 mb-2">
                      Add cities, states, or countries you'd like to work in
                    </p>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {(form.preferred_locations || []).map((loc, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low border border-surface-container-high text-sm shrink-0 whitespace-nowrap"
                        >
                          {loc}
                          <button
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                preferred_locations:
                                  form.preferred_locations.filter(
                                    (_, i) => i !== idx,
                                  ),
                              })
                            }
                            className="p-0.5 hover:bg-rose-50/50 rounded-full text-rose-500"
                            aria-label="Remove"
                          >
                            <span className="material-symbols-outlined text-[12px]">
                              close
                            </span>
                          </button>
                        </span>
                      ))}
                      <input
                        type="text"
                        placeholder="Add location (city, state, country)"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && e.target.value.trim()) {
                            e.preventDefault();
                            setForm({
                              ...form,
                              preferred_locations: [
                                ...(form.preferred_locations || []),
                                e.target.value.trim(),
                              ],
                            });
                            e.target.value = "";
                          }
                        }}
                        className="min-w-[220px] w-full sm:min-w-[300px] flex-1 px-3 py-2 rounded-xl border border-surface-container-high text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.open_to_relocation}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            open_to_relocation: e.target.checked,
                          })
                        }
                        className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary/20 shrink-0"
                      />
                      <span className="text-on-surface-variant">
                        Open to relocation
                      </span>
                    </label>
                  </div>

                  {/* 7.4 Availability */}
                  <div className="min-w-0">
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">
                      Availability
                    </label>
                    <CustomSelect
                      value={form.availability}
                      onChange={(value) =>
                        setForm({ ...form, availability: value })
                      }
                      options={[
                        { value: "immediately", label: "Immediately" },
                        { value: "15_days", label: "Within 15 days" },
                        { value: "30_days", label: "Within 30 days" },
                        { value: "60_days", label: "Within 60 days" },
                        { value: "flexible", label: "Flexible" },
                        {
                          value: "after_graduation",
                          label: "Available after graduation",
                        },
                       ]}
                       placeholder="Select availability"
                       bordered
                     />
                  </div>
                </div>
              </form>
            )}

          {/* STEP 7: ADVANCED JOB PREFERENCES (Job Seeker only) */}
          {form.role === "job_seeker" &&
            currentStep.id === "preferences_advanced" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  goNext();
                }}
                className="space-y-4 overflow-x-hidden max-w-full"
              >
                {/* Page Header */}
                <div className="text-center mb-4">
                  <h3 className="font-headline-lg text-xl font-bold text-primary mb-1">
                    Advanced Preferences
                  </h3>
                  <p className="text-sm text-on-surface-variant/70 max-w-2xl mx-auto">
                    Fine-tune your compensation expectations and notification
                    settings.
                  </p>
                </div>

                {/* 7.5 Salary Expectations */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">
                    Salary Expectations (Optional)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                        Minimum
                      </label>
                      <input
                        type="number"
                        value={form.salary_min || ""}
                        onChange={(e) =>
                          setForm({ ...form, salary_min: e.target.value })
                        }
                        placeholder="e.g. 800000"
                        className="w-full px-3 py-2.5 rounded-xl border border-surface-container-high text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                        Maximum
                      </label>
                      <input
                        type="number"
                        value={form.salary_max || ""}
                        onChange={(e) =>
                          setForm({ ...form, salary_max: e.target.value })
                        }
                        placeholder="e.g. 1500000"
                        className="w-full px-3 py-2.5 rounded-xl border border-surface-container-high text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                        Currency
                      </label>
                      <CustomSelect
                        value={form.salary_currency}
                        onChange={(value) =>
                          setForm({ ...form, salary_currency: value })
                        }
                        options={[
                          { value: "INR", label: "INR (₹)" },
                          { value: "USD", label: "USD ($)" },
                          { value: "EUR", label: "EUR (€)" },
                        ]}
                        placeholder="Currency"
                        bordered
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                        Period
                      </label>
                      <CustomSelect
                        value={form.salary_period}
                        onChange={(value) =>
                          setForm({ ...form, salary_period: value })
                        }
                        options={[
                          { value: "annual", label: "Annual CTC" },
                          { value: "monthly", label: "Monthly Stipend" },
                        ]}
                        placeholder="Period"
                        bordered
                      />
                    </div>
                  </div>
                </div>

                {/* 7.6 Job Search Preferences */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">
                    Job Search Preferences
                  </label>
                  <p className="text-[11px] text-on-surface-variant/60 mb-2">
                    Fine-tune what jobs you see
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      {
                        key: "search_entry_level_only",
                        label: "Only show entry-level opportunities",
                      },
                      {
                        key: "search_include_internships",
                        label: "Include internships",
                      },
                      { key: "search_show_remote", label: "Show remote jobs" },
                      {
                        key: "search_include_partial_matches",
                        label: "Include jobs where I meet most requirements",
                      },
                      {
                        key: "search_include_stretch",
                        label: "Include stretch opportunities",
                      },
                    ].map((opt) => (
                      <label
                        key={opt.key}
                        className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-container-low border border-surface-container-high cursor-pointer hover:bg-surface-container hover:border-primary/50 transition-all"
                      >
                        <input
                          type="checkbox"
                          checked={form[opt.key]}
                          onChange={(e) =>
                            setForm({ ...form, [opt.key]: e.target.checked })
                          }
                          className="w-4 h-4 rounded border-surface-container-high text-primary focus:ring-primary/20 shrink-0"
                        />
                        <span className="text-sm text-on-surface-variant">
                          {opt.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </form>
            )}

          {/* STEP 4: WORK & SKILLS (Experience & Projects) */}
          {currentStep.id === "work" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                goNext();
              }}
              className="space-y-6 max-w-full"
            >
                {/* Page Header */}
                <div className="text-center mb-2">
                <h3 className="font-headline-lg text-xl font-bold text-primary mb-1">
                  {form.employment_status === "Student" ||
                  form.employment_status === "Fresher"
                    ? "Show us what you've worked on"
                    : "Your Experience & Projects"}
                </h3>
                <p className="text-sm text-on-surface-variant/70 max-w-2xl mx-auto">
                  {form.employment_status === "Student" ||
                  form.employment_status === "Fresher"
                    ? "Your experience doesn't have to come from a full-time job. Internships, freelance work, academic projects and personal projects count too."
                    : "Add your work experience, internships, freelance work, and projects."}
                </p>
              </div>

              {/* Experience Type Selector */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">
                  What type of experience do you want to add?
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    {
                      type: "fulltime",
                      label: "Full-Time Work",
                      icon: "work",
                      desc: "Permanent or contract roles",
                    },
                    {
                      type: "internship",
                      label: "Internships",
                      icon: "school",
                      desc: "Summer, co-op, apprenticeships",
                    },
                    {
                      type: "freelance",
                      label: "Freelance",
                      icon: "laptop",
                      desc: "Contract, consulting, gig work",
                    },
                    {
                      type: "project",
                      label: "Projects",
                      icon: "folder_open",
                      desc: "Academic, personal, portfolio",
                    },
                  ].map((opt) => (
                    <button
                      key={opt.type}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          experience_type: opt.type,
                          showExperienceForm: true,
                        })
                      }
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        form.experience_type === opt.type
                          ? "bg-primary/5 border-primary shadow-sm"
                          : "bg-surface-container-low border-surface-container-high hover:border-primary/50 hover:bg-surface-container"
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="material-symbols-outlined text-lg text-primary">
                          {opt.icon}
                        </span>
                        <span className="font-semibold text-sm">
                          {opt.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-on-surface-variant/60 ml-6">
                        {opt.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Experience/Project Modal */}
              {form.showExperienceForm && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fadeIn"
                  onClick={() =>
                    setForm({
                      ...form,
                      showExperienceForm: false,
                      experience_type: "",
                    })
                  }
                >
                  <div
                    className="bg-surface-container-low w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-xl animate-slideUp"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between p-4 sm:p-6 border-b border-surface-container-high/50 sticky top-0 bg-surface-container-low rounded-t-2xl z-10">
                      <h4 className="font-headline-sm text-lg font-bold text-primary">
                        Add{" "}
                        {form.experience_type === "fulltime"
                          ? "Full-Time Work"
                          : form.experience_type === "internship"
                            ? "Internship"
                            : form.experience_type === "freelance"
                              ? "Freelance Work"
                              : "Project"}
                      </h4>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            showExperienceForm: false,
                            experience_type: "",
                          })
                        }
                        className="p-1 hover:bg-surface-container rounded-full transition-colors"
                        aria-label="Close"
                      >
                        <span className="material-symbols-outlined text-[24px] text-on-surface-variant">
                          close
                        </span>
                      </button>
                    </div>

                    <div className="p-4 sm:p-6 space-y-4">
                      {/* Common Fields */}
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                              {form.experience_type === "project"
                                ? "Project Name"
                                : "Job Title"}{" "}
                              *
                            </label>
                            <input
                              type="text"
                              value={form.exp_title || ""}
                              onChange={(e) =>
                                setForm({ ...form, exp_title: e.target.value })
                              }
                              placeholder={
                                form.experience_type === "project"
                                  ? "e.g. E-commerce Platform"
                                  : "e.g. Software Engineer"
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                              {form.experience_type === "project"
                                ? "Your Role"
                                : "Company / Organization"}{" "}
                              *
                            </label>
                            <input
                              type="text"
                              value={form.exp_company || ""}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  exp_company: e.target.value,
                                })
                              }
                              placeholder={
                                form.experience_type === "project"
                                  ? "e.g. Lead Developer"
                                  : "e.g. Google, University, Startup"
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
                            />
                          </div>
                        </div>

                        {form.experience_type !== "project" && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                                Location
                              </label>
                              <input
                                type="text"
                                value={form.exp_location || ""}
                                onChange={(e) =>
                                  setForm({
                                    ...form,
                                    exp_location: e.target.value,
                                  })
                                }
                                placeholder="City, Country or Remote"
                                className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                                Employment Type
                              </label>
                              <CustomSelect
                                value={form.exp_employment_type || ""}
                                onChange={(v) =>
                                  setForm({ ...form, exp_employment_type: v })
                                }
                                placeholder="Select type"
                                options={[
                                  { value: "", label: "Select type" },
                                  { value: "Full-time", label: "Full-time" },
                                  { value: "Part-time", label: "Part-time" },
                                  { value: "Contract", label: "Contract" },
                                  { value: "Internship", label: "Internship" },
                                  { value: "Freelance", label: "Freelance" },
                                  {
                                    value: "Apprenticeship",
                                    label: "Apprenticeship",
                                  },
                                  { value: "Volunteer", label: "Volunteer" },
                                ]}
                                bordered
                              />
                            </div>
                          </div>
                        )}

                        {/* Date Fields */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                              Start Date (Optional)
                            </label>
                            <input
                              type="month"
                              value={form.exp_start_date || ""}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  exp_start_date: e.target.value,
                                })
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                              End Date (Optional)
                            </label>
                            <input
                              type="month"
                              value={form.exp_end_date || ""}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  exp_end_date: e.target.value,
                                })
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
                            />
                          </div>
                        </div>

                        {/* Description */}
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                            {form.experience_type === "project"
                              ? "Project Description"
                              : "Responsibilities & Achievements"}{" "}
                            *
                          </label>
                          <textarea
                            rows={4}
                            value={form.exp_description || ""}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                exp_description: e.target.value,
                              })
                            }
                            placeholder={
                              form.experience_type === "project"
                                ? "Describe the project, problem solved, your contributions, and outcomes..."
                                : "Describe your key responsibilities, achievements, metrics, and impact..."
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all resize-none"
                          />
                        </div>

                        {/* Technologies/Skills Used */}
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                            Technologies / Skills Used
                          </label>
                          <div className="flex flex-wrap gap-1.5 min-h-[36px] p-2 bg-surface-container-lowest rounded-lg border border-surface-container-high/50">
                            {(form.exp_skills || []).map((skill, idx) => (
                              <span
                                key={`${skill}-${idx}`}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium"
                              >
                                {skill}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setForm({
                                      ...form,
                                      exp_skills: form.exp_skills.filter(
                                        (_, i) => i !== idx,
                                      ),
                                    })
                                  }
                                  className="p-0.5 hover:bg-primary/20 rounded-full transition-colors"
                                  aria-label={`Remove ${skill}`}
                                >
                                  <span className="material-symbols-outlined text-[10px]">
                                    close
                                  </span>
                                </button>
                              </span>
                            ))}
                            <input
                              type="text"
                              value={form.exp_skill_input || ""}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  exp_skill_input: e.target.value,
                                })
                              }
                              onKeyDown={(e) => {
                                if (
                                  (e.key === "Enter" || e.key === ",") &&
                                  e.target.value.trim()
                                ) {
                                  e.preventDefault();
                                  const skill = e.target.value.trim();
                                  if (!form.exp_skills.includes(skill)) {
                                    setForm({
                                      ...form,
                                      exp_skills: [
                                        ...(form.exp_skills || []),
                                        skill,
                                      ],
                                      exp_skill_input: "",
                                    });
                                  }
                                }
                              }}
                              onBlur={() => {
                                if (form.exp_skill_input.trim()) {
                                  const skill = form.exp_skill_input.trim();
                                  if (!form.exp_skills.includes(skill)) {
                                    setForm({
                                      ...form,
                                      exp_skills: [
                                        ...(form.exp_skills || []),
                                        skill,
                                      ],
                                      exp_skill_input: "",
                                    });
                                  }
                                }
                              }}
                              placeholder="Add skill/tech, press Enter..."
                              className="flex-1 min-w-[120px] px-2 py-1 bg-transparent border-none focus:outline-none text-sm"
                            />
                          </div>
                        </div>

                        {/* Project-specific fields */}
                        {form.experience_type === "project" && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-surface-container-high/50">
                            <div>
                              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                                GitHub Link
                              </label>
                              <input
                                type="url"
                                value={form.exp_github_url || ""}
                                onChange={(e) =>
                                  setForm({
                                    ...form,
                                    exp_github_url: e.target.value,
                                  })
                                }
                                placeholder="https://github.com/username/repo"
                                className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                                Live Demo URL
                              </label>
                              <input
                                type="url"
                                value={form.exp_demo_url || ""}
                                onChange={(e) =>
                                  setForm({
                                    ...form,
                                    exp_demo_url: e.target.value,
                                  })
                                }
                                placeholder="https://your-demo.com"
                                className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
                              />
                            </div>
                          </div>
                        )}

                        {/* Action Buttons */}
                        <div className="flex flex-wrap gap-3 pt-4 border-t border-surface-container-high/50">
                          <button
                            type="button"
                            onClick={() => {
                              // Save to experience array
                              const newExp = {
                                id: Date.now(),
                                type: form.experience_type,
                                title: form.exp_title,
                                company: form.exp_company,
                                location: form.exp_location,
                                employment_type: form.exp_employment_type,
                                start_date: form.exp_start_date,
                                end_date: form.exp_end_date,
                                description: form.exp_description,
                                skills: form.exp_skills || [],
                                github_url: form.exp_github_url,
                                demo_url: form.exp_demo_url,
                              };
                              setForm((prev) => ({
                                ...prev,
                                experiences: [
                                  ...(prev.experiences || []),
                                  newExp,
                                ],
                                showExperienceForm: false,
                                experience_type: "",
                                exp_title: "",
                                exp_company: "",
                                exp_location: "",
                                exp_employment_type: "",
                                exp_start_date: "",
                                exp_end_date: "",
                                exp_description: "",
                                exp_skills: [],
                                exp_skill_input: "",
                                exp_github_url: "",
                                exp_demo_url: "",
                              }));
                            }}
                            disabled={
                              !form.exp_title ||
                              !form.exp_company ||
                              !form.exp_description
                            }
                            className="flex-1 px-6 py-2.5 rounded-xl bg-primary text-on-primary font-semibold text-sm hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Add{" "}
                            {form.experience_type === "project"
                              ? "Project"
                              : "Experience"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                showExperienceForm: false,
                                experience_type: "",
                              })
                            }
                            className="px-6 py-2.5 rounded-xl border border-surface-container-high text-sm font-medium text-on-surface-variant hover:bg-surface-container transition-all"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Added Experiences List */}
              {(form.experiences || []).length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-headline-sm text-lg font-bold text-primary mb-3 flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary">
                      list
                    </span>
                    Your Experience & Projects ({form.experiences.length})
                  </h4>
                  {form.experiences.map((exp, idx) => (
                    <div
                      key={exp.id}
                      className="bg-surface-container-low rounded-xl p-4 border border-surface-container-high/50"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                exp.type === "fulltime"
                                  ? "bg-blue-100 text-blue-800"
                                  : exp.type === "internship"
                                    ? "bg-green-100 text-green-800"
                                    : exp.type === "freelance"
                                      ? "bg-purple-100 text-purple-800"
                                      : "bg-orange-100 text-orange-800"
                              }`}
                            >
                              {exp.type === "fulltime"
                                ? "Full-Time"
                                : exp.type === "internship"
                                  ? "Internship"
                                  : exp.type === "freelance"
                                    ? "Freelance"
                                    : "Project"}
                            </span>
                            <span className="text-[11px] text-on-surface-variant/50">
                              {new Date(exp.start_date).toLocaleDateString(
                                "en-US",
                                { month: "short", year: "numeric" },
                              )}
                              {" – "}
                              {exp.currently_working
                                ? "Present"
                                : new Date(exp.end_date).toLocaleDateString(
                                    "en-US",
                                    { month: "short", year: "numeric" },
                                  )}
                            </span>
                          </div>
                          <h5 className="font-semibold text-base text-on-surface truncate">
                            {exp.title}
                          </h5>
                          <p className="text-sm text-on-surface-variant/70">
                            {exp.company}
                          </p>
                          {exp.location && (
                            <p className="text-[11px] text-on-surface-variant/50 flex items-center gap-1">
                              <span className="material-symbols-outlined text-[12px]">
                                location_on
                              </span>
                              {exp.location}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              experiences: form.experiences.filter(
                                (_, i) => i !== idx,
                              ),
                            })
                          }
                          className="p-1 hover:bg-rose-50/50 rounded-full text-on-surface-variant hover:text-rose-600 transition-colors shrink-0"
                          aria-label="Remove experience"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            delete_outline
                          </span>
                        </button>
                      </div>
                      <p className="text-sm text-on-surface-variant/70 line-clamp-2">
                        {exp.description}
                      </p>
                      {exp.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {exp.skills.map((s) => (
                            <span
                              key={s}
                              className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-medium"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      )}
                      {(exp.github_url || exp.demo_url) && (
                        <div className="flex gap-3 mt-2 text-sm">
                          {exp.github_url && (
                            <a
                              href={exp.github_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-primary hover:underline text-[11px] font-medium"
                            >
                              <span className="material-symbols-outlined text-[14px]">
                                code
                              </span>
                              GitHub
                            </a>
                          )}
                          {exp.demo_url && (
                            <a
                              href={exp.demo_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-primary hover:underline text-[11px] font-medium"
                            >
                              <span className="material-symbols-outlined text-[14px]">
                                open_in_new
                              </span>
                              Live Demo
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Empty State for Students/Freshers */}
              {(!form.experiences || form.experiences.length === 0) &&
                (form.employment_status === "Student" ||
                  form.employment_status === "Fresher") && (
                  <div className="bg-secondary-container/30 rounded-2xl p-6 border border-secondary-container/50 text-center">
                    <span className="material-symbols-outlined text-4xl text-secondary">
                      celebration
                    </span>
                    <h4 className="font-headline-sm text-lg font-bold text-on-secondary-fixed mt-2 mb-1">
                      Haven\'t worked professionally yet? That\'s okay.
                    </h4>
                    <p className="text-sm text-on-secondary-fixed/80 mb-4 max-w-md mx-auto">
                      Add academic projects, personal projects, portfolio work,
                      or internships to demonstrate your skills. Employers value
                      initiative and learning!
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center">
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            experience_type: "project",
                            showExperienceForm: true,
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-secondary-container text-on-secondary-fixed font-semibold text-sm hover:bg-secondary transition-all"
                      >
                        <span className="material-symbols-outlined text-[16px] inline-block mr-1">
                          add
                        </span>
                        Add a Project
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            experience_type: "internship",
                            showExperienceForm: true,
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-secondary-container text-on-secondary-fixed font-semibold text-sm hover:bg-secondary transition-all"
                      >
                        <span className="material-symbols-outlined text-[16px] inline-block mr-1">
                          add
                        </span>
                        Add Internship
                      </button>
                      <button
                        type="button"
                        onClick={() => {}}
                        className="px-4 py-2 rounded-xl border border-surface-container-high text-sm font-medium text-on-surface-variant hover:bg-surface-container transition-all"
                      >
                        Skip for now
                      </button>
                    </div>
                  </div>
                )}

              {/* General Empty State */}
              {(!form.experiences || form.experiences.length === 0) &&
                form.employment_status !== "Student" &&
                form.employment_status !== "Fresher" &&
                !form.showExperienceForm && (
                  <div className="text-center py-8">
                    <span className="material-symbols-outlined text-4xl text-on-surface-variant/30">
                      folder_open
                    </span>
                    <p className="text-sm text-on-surface-variant/60 mt-2">
                      No experience added yet. Select a type above to get
                      started.
                    </p>
                  </div>
                )}
            </form>
          )}

          {/* STEP 5: PROFILE PICTURE */}
          {currentStep.id === "avatar" && (
            <div className="space-y-6 max-w-full">
              <div className="flex flex-col items-center gap-4">
                <div className="relative group">
                  <img
                    src={
                      avatarFile
                        ? URL.createObjectURL(avatarFile)
                        : form.avatar_url ||
                          getDefaultAvatarUrl({
                            role: form.role,
                            gender: form.gender,
                            companyName: form.company_name,
                          })
                    }
                    alt="Profile Picture"
                    crossOrigin="anonymous"
                    onError={(e) => {
                      e.currentTarget.src = getDefaultAvatarUrl({
                        role: form.role,
                        gender: form.gender,
                        companyName: form.company_name,
                      });
                    }}
                    className="w-32 h-32 rounded-full object-contain border-2 border-surface-container-high bg-surface-container-low shadow-lg"
                  />
                  {avatarFile && (
                    <div className="absolute -bottom-2 -right-2 bg-secondary-container p-2 rounded-full shadow-lg">
                      <span className="material-symbols-outlined text-on-secondary-fixed text-[14px]">
                        check_circle
                      </span>
                    </div>
                  )}
                </div>
                <p className="text-xs text-on-surface-variant text-center">
                  {form.role === "employer"
                    ? "Company brand mark"
                    : "Personal avatar"}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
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
                  <p className="mt-1 text-[10px] text-on-surface-variant">
                    {avatarFile.name} selected
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  Upload Resume (Optional)
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setResumeFile(e.target.files[0]);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
                {resumeFile && (
                  <p className="mt-1 text-[10px] text-on-surface-variant">
                    {resumeFile.name} selected
                  </p>
                )}
              </div>

              <p className="text-[10px] text-on-surface-variant/60 text-center italic">
                You can skip this and upload a picture later from your profile
                settings.
              </p>
            </div>
          )}

          {/* STEP 6: REVIEW */}
          {currentStep.id === "review" && (
            isEmployer ? (
              <div className="space-y-5 max-w-full">
                <div className="text-center mb-2">
                  <div className="w-14 h-14 rounded-2xl bg-secondary-container/30 flex items-center justify-center mx-auto mb-3">
                    <span className="material-symbols-outlined text-secondary text-3xl">verified</span>
                  </div>
                  <h3 className="font-headline-lg text-2xl font-bold text-primary mb-1">Your employer profile is ready.</h3>
                  <p className="text-sm text-on-surface-variant/70 max-w-2xl mx-auto">
                    Review your details before entering the dashboard.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-high">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="material-symbols-outlined text-primary text-[20px]">person</span>
                      <h4 className="text-sm font-bold text-primary">Recruiter information</h4>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div><span className="text-on-surface-variant/70">Name:</span> <span className="font-medium text-on-surface">{`${form.first_name || ""} ${form.last_name || ""}`.trim() || form.full_name || "—"}</span></div>
                      <div><span className="text-on-surface-variant/70">Work email:</span> <span className="font-medium text-on-surface">{form.email || "—"}</span></div>
                      <div><span className="text-on-surface-variant/70">Job title:</span> <span className="font-medium text-on-surface">{form.job_title || "—"}</span></div>
                      <div><span className="text-on-surface-variant/70">Phone:</span> <span className="font-medium text-on-surface">{form.phone ? `${form.country_code || ""} ${form.phone}`.trim() : "—"}</span></div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-high">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="material-symbols-outlined text-primary text-[20px]">business</span>
                      <h4 className="text-sm font-bold text-primary">Company profile</h4>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div><span className="text-on-surface-variant/70">Company:</span> <span className="font-medium text-on-surface">{form.company_name || "—"}</span></div>
                      <div><span className="text-on-surface-variant/70">Industry:</span> <span className="font-medium text-on-surface">{form.industry || "—"}</span></div>
                      <div><span className="text-on-surface-variant/70">Size:</span> <span className="font-medium text-on-surface">{form.company_size || "—"}</span></div>
                      <div><span className="text-on-surface-variant/70">Headquarters:</span> <span className="font-medium text-on-surface">{form.headquarters || "—"}</span></div>
                      <div><span className="text-on-surface-variant/70">Website:</span> <span className="font-medium text-on-surface break-all">{form.company_website || "—"}</span></div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-high">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="material-symbols-outlined text-primary text-[20px]">tune</span>
                      <h4 className="text-sm font-bold text-primary">Hiring preferences</h4>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div><span className="text-on-surface-variant/70">Roles:</span> <span className="font-medium text-on-surface">{Array.isArray(form.hiring_roles) && form.hiring_roles.length ? form.hiring_roles.join(", ") : "—"}</span></div>
                      <div><span className="text-on-surface-variant/70">Locations:</span> <span className="font-medium text-on-surface">{Array.isArray(form.hiring_locations) && form.hiring_locations.length ? form.hiring_locations.join(", ") : "—"}</span></div>
                      <div><span className="text-on-surface-variant/70">Work modes:</span> <span className="font-medium text-on-surface">{Array.isArray(form.hiring_work_modes) && form.hiring_work_modes.length ? form.hiring_work_modes.join(", ") : "—"}</span></div>
                      <div><span className="text-on-surface-variant/70">Employment types:</span> <span className="font-medium text-on-surface">{Array.isArray(form.hiring_employment_types) && form.hiring_employment_types.length ? form.hiring_employment_types.join(", ") : "—"}</span></div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-high">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="material-symbols-outlined text-primary text-[20px]">groups</span>
                      <h4 className="text-sm font-bold text-primary">Team status</h4>
                    </div>
                    {Array.isArray(form.hiring_team_members) && form.hiring_team_members.length > 0 ? (
                      <div className="space-y-2">
                        {form.hiring_team_members.map((m, idx) => (
                          <div key={`${m.email}-${idx}`} className="flex items-center justify-between gap-2 text-sm">
                            <span className="text-on-surface truncate">{m.email}</span>
                            <span className="text-on-surface-variant/70 text-xs shrink-0">{m.role} · {m.status || "Pending"}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-on-surface-variant/70">No team members invited yet. You can invite colleagues later from your dashboard.</p>
                    )}
                  </div>
                </div>

                <div className={`p-4 rounded-2xl border ${form.company_verified ? "bg-emerald-50/60 border-emerald-200" : "bg-amber-50/60 border-amber-200"}`}>
                  <div className="flex items-start gap-3">
                    <span className={`material-symbols-outlined text-[24px] mt-0.5 ${form.company_verified ? "text-emerald-700" : "text-amber-700"}`}>
                      {form.company_verified ? "verified" : "hourglass_top"}
                    </span>
                    <div>
                      <h4 className={`text-sm font-bold mb-1 ${form.company_verified ? "text-emerald-900" : "text-amber-900"}`}>
                        {form.company_verified ? "Verified Employer" : "Verification Pending"}
                      </h4>
                      <p className={`text-sm ${form.company_verified ? "text-emerald-800/80" : "text-amber-800/80"}`}>
                        {form.company_verified
                          ? "Your company has been verified and your recruiter account is ready for hiring."
                          : "Your company profile may require verification before certain hiring features become available."}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-on-surface-variant/70 text-center">
                  Depending on the verification policy, the employer can enter the dashboard immediately while some capabilities—such as publishing jobs—may be restricted until verification.
                </p>
              </div>
            ) : (
            <div className="space-y-4 max-w-full">
              {/* Profile Details Grid - Includes Avatar */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 gap-x-3 gap-y-2">
                {/* Avatar + Name + Role - single cell */}
                <div className="p-2.5 rounded-lg bg-surface-container-low border border-surface-container-high min-w-0 flex items-center gap-3">
                  <img
                    src={
                      avatarFile
                        ? URL.createObjectURL(avatarFile)
                        : form.avatar_url ||
                          getDefaultAvatarUrl({
                            role: form.role,
                            gender: form.gender,
                            companyName: form.company_name,
                          })
                    }
                    alt="Avatar"
                    crossOrigin="anonymous"
                    className="w-12 h-12 rounded-full object-cover border-2 border-surface-container-high bg-surface-container-low shadow-sm flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-headline-sm text-base font-bold text-on-surface truncate">{form.full_name}</p>
                    <p className="text-sm text-on-surface-variant/70 capitalize">{form.role.replace("_", " ")}</p>
                  </div>
                </div>
                {[
                  { label: "Email", value: form.email },
                  { label: "Gender", value: form.gender || "—" },
                  { label: "Phone", value: form.phone || "—" },
                  { label: "Location", value: form.location || "—" },
                  { label: "Headline", value: form.headline || "—" },
                  { label: "Career Level", value: form.career_level || "—" },
                  { label: "Current Status", value: form.current_status || "—" },
                  { label: "Target Roles", value: form.target_roles?.length ? form.target_roles.join(", ") : "—" },
                  { label: "LinkedIn", value: form.linkedin_url || "—" },
                  { label: "Education", value: form.education || "—" },
                  { label: "Experience", value: form.experience || "—" },
                  { label: "Job Types", value: form.preferred_job_types?.length ? form.preferred_job_types.join(", ") : "—" },
                  { label: "Work Modes", value: form.preferred_work_modes?.length ? form.preferred_work_modes.join(", ") : "—" },
                  { label: "Preferred Locations", value: form.preferred_locations?.length ? form.preferred_locations.join(", ") : "—" },
                  { label: "Availability", value: form.availability || "—" },
                ].map((item, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-surface-container-low border border-surface-container-high min-w-0">
                    <span className="text-[9px] uppercase font-bold text-on-surface-variant/60 block mb-0.5 tracking-wider">
                      {item.label}
                    </span>
                    <p className="text-sm font-medium text-on-surface truncate max-w-full">{item.value}</p>
                  </div>
                ))}

                {form.role === "employer" && (
                  <div className="p-2.5 rounded-lg bg-surface-container-low border border-surface-container-high min-w-0">
                    <span className="text-[9px] uppercase font-bold text-on-surface-variant/60 block mb-0.5 tracking-wider">
                      Company
                    </span>
                    <p className="text-sm font-medium text-on-surface truncate max-w-full">{form.company_name}</p>
                  </div>
                )}
              </div>

              {form.role === "employer" && Array.isArray(form.hiring_team_members) && form.hiring_team_members.length > 0 && (
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                  <span className="text-[9px] uppercase font-bold text-on-surface-variant/60 block mb-2 tracking-wider">
                    Hiring Team
                  </span>
                  <div className="space-y-2">
                    {form.hiring_team_members.map((m, idx) => (
                      <div key={`${m.email}-${idx}`} className="flex items-center justify-between gap-2 text-sm">
                        <span className="text-on-surface truncate">{m.email}</span>
                        <span className="text-on-surface-variant/70 text-xs shrink-0">{m.role} · {m.status || "Pending"}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Skills */}
              {form.role === "job_seeker" && form.skills && form.skills.length > 0 && (
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                  <span className="text-[9px] uppercase font-bold text-on-surface-variant/60 block mb-2 tracking-wider">
                    Skills
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {form.skills.map((s, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-medium">{s.name}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Professional Bio */}
              {form.bio && (
                <div className="p-3 rounded-xl bg-secondary-container/10 border border-secondary-container/20">
                  <span className="text-[9px] uppercase font-bold text-secondary block mb-1.5 tracking-wider">
                    Professional Bio
                  </span>
                  <p className="text-sm text-on-surface-variant line-clamp-3">{form.bio}</p>
                </div>
              )}

              {/* Experience & Projects */}
              {form.experiences && form.experiences.length > 0 && (
                <div className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high">
                  <span className="text-[9px] uppercase font-bold text-on-surface-variant/60 block mb-2 tracking-wider">
                    Experience & Projects
                  </span>
                  <div className="space-y-2">
                    {form.experiences.map((exp, idx) => (
                      <div key={idx} className="p-2 rounded-lg bg-surface-container-lowest border border-surface-container-high/50">
                        <p className="text-sm font-medium text-on-surface">{exp.title} — {exp.company}</p>
                        <p className="text-xs text-on-surface-variant/70">{exp.type} • {exp.location || "Remote"}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            )
          )}

          {/* Navigation Footer - At bottom of content */}
          <div className="mt-auto pt-6 pb-2 sm:pb-3 border-t border-surface-container-low flex items-center justify-between gap-3 sticky bottom-0 bg-surface-container-lowest">
            <button
              type="button"
              onClick={goPrev}
              disabled={stepIndex === 0 || loading}
              className="px-5 py-2.5 rounded-full font-label-md text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors disabled:opacity-50"
            >
              {stepIndex === 0 ? "Skip" : "Back"}
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={(e) =>
                  stepIndex === STEPS.length - 1 ? handleSubmit(e) : goNext()
                }
                disabled={loading}
                className={`px-6 py-2.5 rounded-full font-label-md text-xs font-bold transition-all shadow-xs ${stepIndex === STEPS.length - 1 ? "bg-secondary-container text-on-secondary-fixed shadow-[0_4px_16px_rgba(204,242,26,0.35)] hover:bg-secondary-fixed-dim" : "bg-primary text-secondary-container shadow-xs hover:bg-primary/90"}`}
              >
                {stepIndex === STEPS.length - 1 ? (
                  <span className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-base">
                      check_circle
                    </span>
                    <span>{isEmployer ? "Go to Employer Dashboard" : "Finish Onboarding"}</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <span>Next</span>
                    <span className="material-symbols-outlined text-base">
                      arrow_forward
                    </span>
                  </span>
                )}
              </button>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
