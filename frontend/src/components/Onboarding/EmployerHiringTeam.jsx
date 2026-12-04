import React, { useState } from "react";
import CustomSelect from "../CustomSelect";

const TEAM_ROLES = [
  { value: "Hiring Manager", label: "Hiring Manager" },
  { value: "Recruiter", label: "Recruiter" },
  { value: "Interviewer", label: "Interviewer" },
  { value: "Reviewer", label: "Reviewer" },
];

export default function EmployerHiringTeam({ form, setForm }) {
  const [showModal, setShowModal] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState("");

  const members = Array.isArray(form.hiring_team_members) ? form.hiring_team_members : [];

  const validateEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((v || "").trim());

  const closeModal = () => {
    setShowModal(false);
    setEmail("");
    setRole("");
    setError("");
  };

  const handleInvite = () => {
    const em = email.trim().toLowerCase();
    if (!em || !validateEmail(em)) {
      setError("Enter a valid email address.");
      return;
    }
    if (!role) {
      setError("Select a team member role.");
      return;
    }
    if (members.some((m) => (m.email || "").toLowerCase() === em)) {
      setError("This email is already in the list.");
      return;
    }
    setForm({
      ...form,
      hiring_team_members: [...members, { email: em, role, status: "Pending" }],
    });
    closeModal();
  };

  const removeMember = (idx) => {
    setForm({
      ...form,
      hiring_team_members: members.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-6 max-w-full">
      <div className="text-center mb-2">
        <h3 className="font-headline-lg text-xl font-bold text-primary mb-1">Build your hiring team.</h3>
        <p className="text-sm text-on-surface-variant/70 max-w-2xl mx-auto">
          Invite colleagues to collaborate on recruitment. You can also do this later.
        </p>
      </div>

      <div className="rounded-2xl border border-surface-container-high bg-surface-container-low/40 p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">groups</span>
            <h4 className="font-headline-sm text-lg font-bold text-primary">Team invitations</h4>
          </div>
          <span className="text-xs text-on-surface-variant/70">{members.length} member{members.length !== 1 ? "s" : ""} added</span>
        </div>

        {members.length > 0 && (
          <div className="space-y-2">
            {members.map((m, idx) => (
              <div
                key={`${m.email}-${idx}`}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-lowest border border-surface-container-high/60"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-on-surface truncate">{m.email}</p>
                  <p className="text-xs text-on-surface-variant/70">
                    {m.role} · <span className="font-medium text-on-surface-variant">{m.status || "Pending"}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeMember(idx)}
                  className="p-1.5 rounded-full hover:bg-rose-50/60 text-on-surface-variant hover:text-rose-600 transition-colors shrink-0"
                  aria-label={`Remove ${m.email}`}
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>
            ))}
          </div>
        )}

        {members.length === 0 && (
          <div className="text-center py-6 text-on-surface-variant/70">
            <span className="material-symbols-outlined text-4xl text-on-surface-variant/40">person_add</span>
            <p className="text-sm mt-2">No team members added yet. Invite people to collaborate on hiring.</p>
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-2 border-t border-surface-container-high/50">
          <button
            type="button"
            onClick={() => {
              setError("");
              setShowModal(true);
            }}
            className="px-5 py-2.5 rounded-xl bg-primary text-on-primary font-semibold text-sm hover:bg-primary/90 transition-all"
          >
            <span className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[18px]">person_add</span>
              Invite team member
            </span>
          </button>
        </div>

        <p className="text-[10px] text-on-surface-variant/60">
          For the first release, team invitations are optional and can be completed later.
        </p>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fadeIn"
          onClick={closeModal}
        >
          <div
            className="bg-surface-container-low w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl shadow-xl animate-slideUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 sm:p-6 border-b border-surface-container-high/50 sticky top-0 bg-surface-container-low rounded-t-2xl z-10">
              <h4 className="font-headline-sm text-lg font-bold text-primary">Invite team member</h4>
              <button
                type="button"
                onClick={closeModal}
                className="p-1 hover:bg-surface-container rounded-full transition-colors"
                aria-label="Close"
              >
                <span className="material-symbols-outlined text-[24px] text-on-surface-variant">close</span>
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  Team member email *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="name@company.com"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none ${
                    error ? "border-rose-500 bg-rose-50/50" : "border-surface-container-high"
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  Team member role *
                </label>
                <CustomSelect
                  value={role}
                  onChange={(v) => {
                    setRole(v);
                    if (error) setError("");
                  }}
                  placeholder="Select role"
                  bordered
                  options={TEAM_ROLES}
                />
              </div>

              {error && <p className="text-[11px] text-rose-600 font-bold">{error}</p>}

              <div className="flex flex-wrap gap-3 pt-4 border-t border-surface-container-high/50">
                <button
                  type="button"
                  onClick={handleInvite}
                  className="flex-1 min-w-[140px] px-6 py-2.5 rounded-xl bg-primary text-on-primary font-semibold text-sm hover:bg-primary/90 transition-all"
                >
                  Add another
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-6 py-2.5 rounded-xl border border-surface-container-high text-sm font-medium text-on-surface-variant hover:bg-surface-container transition-all"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
