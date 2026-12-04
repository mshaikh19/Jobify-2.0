import React, { useState, useEffect, useRef } from "react";
import CustomSelect from "../CustomSelect";

export default function EmployerCompanyInfo({ form, setForm, errors }) {
  const e = errors || {};
  const [hqQuery, setHqQuery] = useState(form.headquarters || "");
  const [hqOpts, setHqOpts] = useState([]);
  const debounce = useRef(null);
  useEffect(() => {
    if (!hqQuery || hqQuery.trim().length < 2) { setHqOpts([]); return; }
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(hqQuery.trim())}&format=json&limit=15&addressdetails=1`);
        const data = await res.json();
        const names = Array.isArray(data) ? data.map((it) => it?.display_name).filter(Boolean) : [];
        setHqOpts([...new Set(names)]);
      } catch {
        setHqOpts([]);
      }
    }, 300);
  }, [hqQuery]);
  const cls = (has) => `w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${has ? "border-rose-500 bg-rose-50/50" : "border-surface-container-high"}`;
  const msg = (t) => t ? <p className="mt-1 text-[10px] text-rose-600 font-bold">{t}</p> : null;
  return (
    <form onSubmit={(ev) => ev.preventDefault()} className="space-y-6 max-w-full">
      <div className="text-center mb-4">
        <h3 className="font-headline-lg text-xl font-bold text-primary mb-1">Tell us about your company</h3>
        <p className="text-sm text-on-surface-variant/70 max-w-2xl mx-auto">Help candidates understand your organization.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Company Name *</label>
          <input type="text" value={form.company_name || ""} onChange={(ev) => setForm({ ...form, company_name: ev.target.value })} placeholder="e.g. Acme Inc." className={cls(e.company_name)} />
          {msg(e.company_name)}
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Company Website</label>
          <input type="url" value={form.company_website || ""} onChange={(ev) => setForm({ ...form, company_website: ev.target.value })} placeholder="https://company.com" className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Company Email *</label>
          <input type="email" value={form.company_email || ""} onChange={(ev) => setForm({ ...form, company_email: ev.target.value })} placeholder="contact@company.com" className={cls(e.company_email)} />
          {msg(e.company_email)}
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Company Phone *</label>
          <div className="flex gap-2">
            <CustomSelect value={form.country_code || "+91"} onChange={(v) => setForm({ ...form, country_code: v })} placeholder="Code" bordered options={[
              { value: "+1", label: "+1 US" },
              { value: "+44", label: "+44 UK" },
              { value: "+91", label: "+91 IN" },
              { value: "+61", label: "+61 AU" },
              { value: "+81", label: "+81 JP" },
              { value: "+49", label: "+49 DE" },
              { value: "+33", label: "+33 FR" },
              { value: "+86", label: "+86 CN" },
            ]} className="w-28" />
            <input type="tel" value={form.company_phone || ""} onChange={(ev) => setForm({ ...form, company_phone: ev.target.value })} placeholder="e.g. 9876543210" className={`flex-1 px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${e.company_phone ? "border-rose-500 bg-rose-50/50" : "border-surface-container-high"}`} />
          </div>
          {msg(e.company_phone)}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Industry *</label>
          <CustomSelect value={form.industry || ""} onChange={(v) => setForm({ ...form, industry: v })} placeholder="Select industry" bordered options={[
            { value: "Technology", label: "Technology" },
            { value: "Finance", label: "Finance" },
            { value: "Healthcare", label: "Healthcare" },
            { value: "Education", label: "Education" },
            { value: "E-commerce", label: "E-commerce" },
            { value: "Manufacturing", label: "Manufacturing" },
            { value: "Consulting", label: "Consulting" },
            { value: "Media", label: "Media & Entertainment" },
            { value: "Real Estate", label: "Real Estate" },
            { value: "Logistics", label: "Logistics" },
            { value: "Other", label: "Other" },
          ]} />
          {msg(e.industry)}
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Company Size *</label>
          <CustomSelect value={form.company_size || ""} onChange={(v) => setForm({ ...form, company_size: v })} placeholder="Select size" bordered options={[
            { value: "1-10", label: "1–10 employees" },
            { value: "11-50", label: "11–50" },
            { value: "51-200", label: "51–200" },
            { value: "201-500", label: "201–500" },
            { value: "501-1000", label: "501–1,000" },
            { value: "1001-5000", label: "1,001–5,000" },
            { value: "5000+", label: "5,000+" },
          ]} />
          {msg(e.company_size)}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="relative">
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Headquarters *</label>
          <input type="text" value={hqQuery} onChange={(ev) => { setHqQuery(ev.target.value); setForm({ ...form, headquarters: ev.target.value }); }} placeholder="Type any city worldwide" className={cls(e.headquarters)} />
          {hqOpts.length > 0 && (
            <ul className="absolute z-10 w-full mt-1 bg-white border border-surface-container-high rounded-xl shadow-md max-h-48 overflow-y-auto">
              {hqOpts.map((c) => (
                <li key={c} onClick={() => { setHqQuery(c); setForm({ ...form, headquarters: c }); setHqOpts([]); }} className="px-3.5 py-2 text-sm cursor-pointer hover:bg-surface-container-low">{c}</li>
              ))}
            </ul>
          )}
          {msg(e.headquarters)}
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Company Type *</label>
          <CustomSelect value={form.company_type || ""} onChange={(v) => setForm({ ...form, company_type: v })} placeholder="Select type" bordered dropUp options={[
            { value: "startup", label: "Startup" },
            { value: "small_business", label: "Small Business" },
            { value: "medium_business", label: "Medium Business" },
            { value: "large_enterprise", label: "Large Enterprise" },
            { value: "nonprofit", label: "Non-profit" },
            { value: "government", label: "Government" },
            { value: "educational", label: "Educational Institution" },
            { value: "other", label: "Other" },
          ]} />
          {msg(e.company_type)}
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Founded Year (Optional)</label>
          <input type="number" value={form.founded_year || ""} onChange={(ev) => setForm({ ...form, founded_year: ev.target.value })} placeholder="e.g. 2015" className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all" />
        </div>
      </div>
    </form>
  );
}
