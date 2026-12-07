import React from 'react';
import { STATUS_LABELS, screeningQuestionFor, answerText } from './pipelineConstants';
import ScreeningAnswers from './ScreeningAnswers';
import CustomSelect from '../../CustomSelect';

export default function ApplicationCard({
  app,
  job,
  expandedId,
  setExpandedId,
  updatingId,
  handleStatusChange,
  optionsForStatus,
}) {
  const expanded = expandedId === app.id;
  const answers = app.screening_answers || [];

  return (
    <div
      key={app.id}
      className="bg-surface-container-lowest rounded-xl p-3.5 border border-surface-container-high shadow-xs hover:border-primary/40 transition-all space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-primary-container text-secondary-container font-bold text-xs flex items-center justify-center shrink-0">
            {app.seeker_name.charAt(0)}
          </div>
          <div>
            <h4 className="font-bold text-xs text-primary leading-tight">{app.seeker_name}</h4>
            <span className="text-[10px] text-on-surface-variant block">{app.job_title}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold text-on-surface-variant">
          {app.current_stage_name || STATUS_LABELS[app.status] || 'Applied'}
        </span>
        <button
          type="button"
          onClick={() => setExpandedId(expanded ? null : app.id)}
          className="inline-flex items-center gap-1 text-[10px] font-bold text-primary hover:underline"
        >
          <span className="material-symbols-outlined text-xs">folder_open</span>
          {expanded ? 'Hide record' : 'Full record'}
        </button>
      </div>

      {app.recruiter_notes && !expanded && (
        <p className="text-[10px] text-on-surface-variant/90 bg-surface-container-low p-2 rounded-lg italic">
          Internal note: &quot;{app.recruiter_notes}&quot;
        </p>
      )}

      {expanded && (
        <ScreeningAnswers
          answers={answers}
          job={job}
          expandedId={expandedId}
          appId={app.id}
          setExpandedId={setExpandedId}
          screeningQuestionFor={screeningQuestionFor}
          answerText={answerText}
        />
      )}

      <div className="pt-2 border-t border-surface-container-low flex items-center justify-between text-[10px]">
        <span className="text-on-surface-variant font-medium">Stage:</span>
        <CustomSelect
          value={app.status}
          onChange={(next) => handleStatusChange(app.id, next)}
          disabled={updatingId === app.id}
          options={optionsForStatus(app.status).map(opt => ({ value: opt.value, label: opt.label }))}
          placeholder="Stage"
          bordered
          dense
          className="w-36"
        />
      </div>
    </div>
  );
}