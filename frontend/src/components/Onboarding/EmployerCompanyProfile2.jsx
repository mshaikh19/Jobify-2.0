import React from "react";
export default function EmployerCompanyProfile2({ form, setForm }) {
  return (
    <form onSubmit={(e)=>e.preventDefault()} className="space-y-6 max-w-full">
      <div className="text-center mb-4">
        <h3 className="font-headline-lg text-xl font-bold text-primary mb-1">Company presence</h3>
        <p className="text-sm text-on-surface-variant/70 max-w-2xl mx-auto">Share your work environment and online presence.</p>
      </div>
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Work environment</label>
        <input type="text" value={form.work_environment || ""} onChange={(e)=>setForm({...form, work_environment: e.target.value})} placeholder="e.g. Hybrid, open office" className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Social media links</label>
          <input type="url" value={form.social_links || ""} onChange={(e)=>setForm({...form, social_links: e.target.value})} placeholder="https://linkedin.com/company/..." className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all" />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Website</label>
          <input type="url" value={form.website || ""} onChange={(e)=>setForm({...form, website: e.target.value})} placeholder="https://company.com" className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all" />
        </div>
      </div>
    </form>
  );
}
