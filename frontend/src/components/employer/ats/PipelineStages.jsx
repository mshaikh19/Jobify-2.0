import React from 'react';

export default function PipelineStages({ job }) {
  if (!job) return null;

  const stages = job.interview_stages || [];

  if (stages.length === 0) {
    return (
      <div className="bg-surface-container-lowest rounded-2xl p-4 border border-surface-container-high">
        <div className="flex items-center gap-2 mb-3">
          <span className="material-symbols-outlined text-primary text-lg">account_tree</span>
          <h2 className="text-sm font-bold text-primary">
            {job.title} · Configured pipeline
          </h2>
        </div>
        <p className="text-xs text-on-surface-variant">
          No interview stages configured for this requisition.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-4 border border-surface-container-high">
      <div className="flex items-center gap-2 mb-3">
        <span className="material-symbols-outlined text-primary text-lg">account_tree</span>
        <h2 className="text-sm font-bold text-primary">
          {job.title} · Configured pipeline
        </h2>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {[...stages]
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          .map((stage, index) => (
            <React.Fragment key={`${stage.name}-${index}`}>
              {index > 0 && (
                <span className="material-symbols-outlined text-on-surface-variant/50 text-base">arrow_forward</span>
              )}
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container text-primary text-[11px] font-bold">
                <span className="material-symbols-outlined text-sm">flag</span>
                {stage.name}
                {stage.duration_minutes ? (
                  <span className="text-on-surface-variant font-medium">· {stage.duration_minutes}m</span>
                ) : null}
              </span>
            </React.Fragment>
          ))}
      </div>
    </div>
  );
}