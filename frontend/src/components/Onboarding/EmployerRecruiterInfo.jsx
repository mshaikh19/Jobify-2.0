import React from "react";
import CustomSelect from "../CustomSelect";

export default function EmployerRecruiterInfo({ form, setForm, errors, onAvatarChange }) {
  return (
    <form onSubmit={(e) => e.preventDefault()} className="space-y-6 max-w-full">
      <div className="text-center mb-4">
        <h3 className="font-headline-lg text-xl font-bold text-primary mb-1">
          Let's set up your recruiter profile
        </h3>
        <p className="text-sm text-on-surface-variant/70 max-w-2xl mx-auto">
          Tell us about yourself so candidates know who they're connecting with.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
            First Name *
          </label>
          <input
            type="text"
            value={form.first_name || ""}
            onChange={(e) => setForm({ ...form, first_name: e.target.value })}
            placeholder="e.g. John"
            className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.first_name ? "border-rose-500 bg-rose-50/50" : "border-surface-container-high"}`}
          />
          {errors.first_name && (
            <p className="mt-1 text-[10px] text-rose-600 font-bold">
              {errors.first_name}
            </p>
          )}
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
            Last Name *
          </label>
          <input
            type="text"
            value={form.last_name || ""}
            onChange={(e) => setForm({ ...form, last_name: e.target.value })}
            placeholder="e.g. Doe"
            className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.last_name ? "border-rose-500 bg-rose-50/50" : "border-surface-container-high"}`}
          />
          {errors.last_name && (
            <p className="mt-1 text-[10px] text-rose-600 font-bold">
              {errors.last_name}
            </p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
            Work Email *
          </label>
          <input
            type="email"
            value={form.email || ""}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="john@company.com"
            className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${errors.email ? "border-rose-500 bg-rose-50/50" : "border-surface-container-high"}`}
          />
          {errors.email && (
            <p className="mt-1 text-[10px] text-rose-600 font-bold">
              {errors.email}
            </p>
          )}
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
            Phone Number
          </label>
          <div className="flex gap-2">
            <CustomSelect
              value={form.country_code || "+91"}
              onChange={(v) => setForm({ ...form, country_code: v })}
              placeholder="Code"
              bordered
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
            />
            <input
              type="tel"
              value={form.phone || ""}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="e.g. 9876543210"
              className="flex-1 px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
            />
          </div>
        </div>
      </div>
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
          Job Title / Designation *
        </label>
        <CustomSelect
          value={form.job_title || ""}
          onChange={(v) => setForm({ ...form, job_title: v })}
          placeholder="Select designation"
          bordered
          options={[
            { value: "recruiter", label: "Recruiter" },
            { value: "hr_manager", label: "HR Manager" },
            { value: "talent_acquisition", label: "Talent Acquisition Specialist" },
            { value: "hiring_manager", label: "Hiring Manager" },
            { value: "founder", label: "Founder / Co-founder" },
            { value: "team_lead", label: "Team Lead" },
            { value: "other", label: "Other" },
          ]}
        />
        {errors.job_title && (
          <p className="mt-1 text-[10px] text-rose-600 font-bold">
            {errors.job_title}
          </p>
        )}
      </div>
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
          LinkedIn Profile (Optional)
        </label>
        <input
          type="url"
          value={form.linkedin_url || ""}
          onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
          placeholder="https://linkedin.com/in/..."
          className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
        />
      </div>
    </form>
  );
}
