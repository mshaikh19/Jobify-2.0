import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

const COMMON_SKILLS = [
  'Python', 'JavaScript', 'TypeScript', 'Java', 'C#', 'C++', 'Go', 'Rust', 'PHP', 'Ruby', 'Swift', 'Kotlin', 'Scala', 'R', 'MATLAB', 'SQL', 'HTML', 'CSS', 'Bash', 'PowerShell',
  'React', 'Vue.js', 'Angular', 'Svelte', 'Next.js', 'Nuxt.js', 'Remix', 'Tailwind CSS', 'Styled Components', 'Redux', 'Zustand', 'React Query', 'Vuex', 'Pinia', 'Webpack', 'Vite', 'ESLint', 'Prettier', 'Jest', 'Cypress', 'Playwright', 'Storybook',
  'Node.js', 'Express', 'FastAPI', 'Django', 'Flask', 'Spring Boot', 'ASP.NET Core', 'NestJS', 'Koa', 'Hapi', 'GraphQL', 'REST APIs', 'gRPC', 'WebSockets', 'Microservices', 'Serverless', 'AWS Lambda', 'Firebase',
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Elasticsearch', 'Cassandra', 'DynamoDB', 'Firebase', 'Supabase', 'Prisma', 'TypeORM', 'Sequelize', 'Mongoose', 'Drizzle ORM',
  'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Terraform', 'Ansible', 'Helm', 'Prometheus', 'Grafana', 'Datadog', 'ELK Stack', 'Jenkins', 'GitLab CI', 'GitHub Actions', 'CircleCI', 'ArgoCD', 'Flux', 'Istio', 'Linkerd',
  'Pandas', 'NumPy', 'Scikit-learn', 'TensorFlow', 'PyTorch', 'Keras', 'Hugging Face', 'LangChain', 'OpenAI API', 'LangGraph', 'MLflow', 'Airflow', 'dbt', 'Spark', 'Kafka', 'Flink', 'Snowflake', 'BigQuery', 'Looker', 'Tableau', 'Power BI',
  'React Native', 'Flutter', 'SwiftUI', 'Jetpack Compose', 'Expo', 'Ionic', 'Capacitor', 'Xamarin',
  'Jest', 'Vitest', 'Mocha', 'Cypress', 'Playwright', 'Puppeteer', 'Supertest', 'MSW', 'ESLint', 'SonarQube', 'Codecov',
  'OAuth', 'JWT', 'OIDC', 'SAML', 'Keycloak', 'Auth0', 'Firebase Auth', 'Passport.js', 'Helmet', 'CORS', 'CSP', 'OWASP',
  'Microservices', 'Event-Driven Architecture', 'CQRS', 'Event Sourcing', 'DDD', 'Clean Architecture', 'Hexagonal Architecture', 'SOLID', 'Design Patterns', 'TDD', 'BDD',
  'Git', 'GitHub', 'GitLab', 'Bitbucket', 'Jira', 'Confluence', 'Notion', 'Linear', 'Figma', 'Sketch', 'Adobe XD', 'Postman', 'Insomnia', 'Swagger', 'OpenAPI',
];

function SkillSelector({ 
  label, 
  value, 
  onChange, 
  placeholder = 'Search skills...',
  allowCustom = true,
  showProficiency = false,
  proficiencyOptions = [
    { value: 'Beginner', label: 'Beginner' },
    { value: 'Intermediate', label: 'Intermediate' },
    { value: 'Advanced', label: 'Advanced' },
    { value: 'Expert', label: 'Expert' },
  ]
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSkills, setSelectedSkills] = useState(value || []);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [dropdownStyle, setDropdownStyle] = useState({});
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);

  const commit = (next) => {
    setSelectedSkills(next);
    if (onChange) onChange(next);
  };

  const handleSkillSelect = (skillName) => {
    const isSelected = selectedSkills.some(s => s.name === skillName);
    commit(
      isSelected
        ? selectedSkills.filter(s => s.name !== skillName)
        : [...selectedSkills, { name: skillName, proficiency: 'Intermediate' }]
    );
    setSearchQuery('');
    setActiveIndex(-1);
  };

  const handleCustomSkillAdd = (e) => {
    e.preventDefault();
    const name = searchQuery.trim();
    if (name && !selectedSkills.some(s => s.name.toLowerCase() === name.toLowerCase())) {
      commit([...selectedSkills, { name, proficiency: 'Intermediate' }]);
      setSearchQuery('');
    }
  };

  const handleProficiencyChange = (skillName, proficiency) => {
    commit(selectedSkills.map(s =>
      s.name === skillName ? { ...s, proficiency } : s
    ));
  };

  const handleRemove = (skillName) => {
    commit(selectedSkills.filter(s => s.name !== skillName));
  };

  useEffect(() => {
    setSelectedSkills(value || []);
  }, [value]);

  // Calculate dropdown position
  const updateDropdownPosition = () => {
    if (!inputRef.current) return;
    const rect = inputRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const estimatedHeight = 300;
    const dropUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(300, (dropUp ? spaceAbove : spaceBelow) - 12));

    setDropdownStyle({
      position: 'fixed',
      left: rect.left,
      width: Math.max(rect.width, 240),
      maxHeight,
      zIndex: 10050,
      ...(dropUp
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (inputRef.current && !inputRef.current.contains(e.target) && dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Update position on scroll/resize
  useEffect(() => {
    if (isOpen) {
      updateDropdownPosition();
      window.addEventListener('scroll', updateDropdownPosition, true);
      window.addEventListener('resize', updateDropdownPosition);
    }
    return () => {
      window.removeEventListener('scroll', updateDropdownPosition, true);
      window.removeEventListener('resize', updateDropdownPosition);
    };
  }, [isOpen]);

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }
    const filtered = COMMON_SKILLS.filter(s => s.toLowerCase().includes(searchQuery.toLowerCase()));
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? filtered.length - 1 : i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && filtered[activeIndex]) {
        handleSkillSelect(filtered[activeIndex]);
      } else if (searchQuery.trim() && allowCustom) {
        handleCustomSkillAdd(e);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const filteredSkills = COMMON_SKILLS.filter(skill => 
    skill.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const dropdownContent = isOpen ? (
    <div
      ref={dropdownRef}
      style={dropdownStyle}
      className="overflow-y-auto overscroll-contain rounded-2xl border border-surface-container-high bg-surface-container-lowest shadow-[0_12px_32px_-4px_rgba(20,48,34,0.18)] py-1.5"
      role="listbox"
    >
      {searchQuery && allowCustom && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleCustomSkillAdd}
          className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-primary hover:bg-surface-container-low flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-sm">add</span>
          Add custom skill: &ldquo;{searchQuery}&rdquo;
        </button>
      )}
      {filteredSkills.slice(0, 50).map((skill, idx) => {
        const isSelected = selectedSkills.some(s => s.name === skill);
        const isActive = idx === activeIndex;
        return (
          <button
            key={skill}
            type="button"
            role="option"
            aria-selected={isSelected}
            onMouseEnter={() => setActiveIndex(idx)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleSkillSelect(skill)}
            className={`w-full px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
              isSelected
                ? 'bg-secondary-container text-on-secondary-fixed font-bold'
                : isActive
                ? 'bg-surface-container-low text-primary'
                : 'text-on-surface hover:bg-surface-container-low'
            }`}
          >
            <span className="flex items-center justify-between gap-2 w-full">
              <span className="truncate">{skill}</span>
              {isSelected && <span className="material-symbols-outlined text-sm shrink-0">check</span>}
            </span>
          </button>
        );
      })}
      {!searchQuery && selectedSkills.length === 0 && (
        <div className="px-3.5 py-2.5 text-xs text-on-surface-variant">
          Start typing to search skills...
        </div>
      )}
      {searchQuery && filteredSkills.length === 0 && !allowCustom && (
        <div className="px-3.5 py-2.5 text-xs text-on-surface-variant">No matching skills</div>
      )}
    </div>
  ) : null;

  return (
    <div className="relative" ref={inputRef}>
      <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
        {label}
      </label>
      
      <div 
        className="flex flex-wrap gap-2 p-3 bg-surface-container-low border border-surface-container-high rounded-xl min-h-[48px] cursor-pointer"
        onClick={() => setIsOpen(true)}
      >
        {selectedSkills
          .filter(s => s.name && s.name.trim())
          .map((skill, index) => (
          <span key={index} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-medium">
            {skill.name}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleRemove(skill.name);
              }}
              className="text-on-primary-container hover:text-on-primary-container/70"
            >
              <span className="material-symbols-outlined text-[14px]">close</span>
            </button>
          </span>
        ))}
        
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={selectedSkills.length > 0 ? 'Add more skills...' : placeholder}
          className="flex-1 min-w-[150px] bg-transparent border-none outline-none text-sm"
          autoComplete="off"
        />
      </div>

      {createPortal(dropdownContent, document.body)}
    </div>
  );
}

export default SkillSelector;