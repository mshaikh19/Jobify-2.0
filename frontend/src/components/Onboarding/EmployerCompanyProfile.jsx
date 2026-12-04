import React, { useState } from "react";

const BENEFITS = ["Flexible working","Remote work","Health insurance","Learning budget","Paid leave","Internship mentorship","Career growth","Performance bonuses"];

export default function EmployerCompanyProfile({ form, setForm }) {
  const [benefits, setBenefits] = useState(Array.isArray(form.benefits) ? form.benefits : []);
  const toggle = (b) => {
    const next = benefits.includes(b) ? benefits.filter(x=>x!==b) : [...benefits, b];
    setBenefits(next);
    setForm({ ...form, benefits: next });
  };
  return (
    <form onSubmit={(e)=>e.preventDefault()} className="space-y-6 max-w-full">
      <div className="text-center mb-4">
        <h3 className="font-headline-lg text-xl font-bold text-primary mb-1">Make your company stand out</h3>
        <p className="text-sm text-on-surface-variant/70 max-w-2xl mx-auto">Help candidates understand your company, your work culture and the opportunities you offer.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Company Logo</label>
          <input type="file" accept="image/*" className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high text-sm" />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Company Banner</label>
          <input type="file" accept="image/*" className="w-full px-3.5 py-2.5 rounded-xl border border-surface-container-high text-sm" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">About the company</label>
          <textarea value={form.about_company || ""} onChange={(e)=>setForm({...form, about_company: e.target.value})} rows={4} className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all resize-none overflow-y-auto" style={{ scrollbarWidth: 'thin' }} />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Mission / Vision</label>
          <textarea value={form.mission || ""} onChange={(e)=>setForm({...form, mission: e.target.value})} rows={4} className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all resize-none overflow-y-auto" style={{ scrollbarWidth: 'thin' }} />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Company culture</label>
          <textarea value={form.culture || ""} onChange={(e)=>setForm({...form, culture: e.target.value})} rows={4} className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all resize-none overflow-y-auto" style={{ scrollbarWidth: 'thin' }} />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Benefits (select)</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {BENEFITS.map((b) => (
              <button key={b} type="button" onClick={() => toggle(b)} className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${benefits.includes(b) ? "bg-primary text-white border-primary" : "bg-surface-container-low text-on-surface-variant border-surface-container-high"}`}>{b}</button>
            ))}
          </div>
        </div>
      </div>
    </form>
  );
}
