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
  onViewProfile,
}) {
  const expanded = expandedId === app.id;
  const answers = app.screening_answers || [];
  const aiScreening = app.ai_screening;

  // AI Screening helpers
  const getScoreColor = (score) => {
    if (!score) return 'text-on-surface-variant';
    const s = score * 100;
    if (s >= 80) return 'text-emerald-600';
    if (s >= 60) return 'text-amber-600';
    if (s >= 40) return 'text-orange-600';
    return 'text-rose-600';
  };

  const getScoreBg = (score) => {
    if (!score) return 'bg-surface-container';
    const s = score * 100;
    if (s >= 80) return 'bg-emerald-50';
    if (s >= 60) return 'bg-amber-50';
    if (s >= 40) return 'bg-orange-50';
    return 'bg-rose-50';
  };

  const getRecommendationColor = (rec) => {
    switch (rec) {
      case 'advance': return 'text-emerald-600 bg-emerald-50';
      case 'hold': return 'text-amber-600 bg-amber-50';
      case 'reject': return 'text-rose-600 bg-rose-50';
      default: return 'text-blue-600 bg-blue-50';
    }
  };

  return (
    <div
      key={app.id}
      className="bg-surface-container-lowest rounded-xl p-3.5 border border-surface-container-high shadow-xs hover:border-primary/40 transition-all space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => onViewProfile?.(app)}
            className="w-7 h-7 rounded-full bg-primary-container text-secondary-container font-bold text-xs flex items-center justify-center shrink-0 hover:opacity-80 transition-opacity"
            aria-label="View candidate profile"
          >
            {app.seeker_name.charAt(0)}
          </button>
          <div className="min-w-0">
            <h4 className="font-bold text-xs text-primary leading-tight truncate">{app.seeker_name}</h4>
            <span className="text-[10px] text-on-surface-variant block truncate">{app.job_title}</span>
          </div>
        </div>

        {/* AI Screening Summary Badge */}
        {aiScreening && (
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${getScoreBg(aiScreening.match_score || aiScreening.overall_score)} ${getScoreColor(aiScreening.match_score || aiScreening.overall_score)}`}
            >
              {(aiScreening.match_score || aiScreening.overall_score ? Math.round((aiScreening.match_score || aiScreening.overall_score) * 100) : '—')}%
            </span>
            {aiScreening.recommendation && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${getRecommendationColor(aiScreening.recommendation)}`}
              >
                {aiScreening.recommendation.charAt(0).toUpperCase() + aiScreening.recommendation.slice(1)}
              </span>
            )}
          </div>
        )}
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
        <p className="text-[10px] text-on-surface-variant/90 bg-surface-container-low p-2 rounded-lg italic break-words">
          Internal note: &quot;{app.recruiter_notes}&quot;
        </p>
      )}

      {expanded && (
        <>
          {aiScreening && (
            <div className="rounded-lg border border-surface-container-high/70 overflow-hidden mb-2">
              <div className="px-2 py-1.5 bg-surface-container-low font-bold text-primary flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">psychology</span>
                AI Screening Summary
              </div>
              <div className="p-2 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <span className={`px-2 py-1 rounded-full text-[9px] font-bold ${getScoreBg(aiScreening.match_score || aiScreening.overall_score)} ${getScoreColor(aiScreening.match_score || aiScreening.overall_score)}`}>
                    Match: {(aiScreening.match_score || aiScreening.overall_score ? Math.round((aiScreening.match_score || aiScreening.overall_score) * 100) : '—')}%
                  </span>
                  {aiScreening.recommendation && (
                    <span className={`px-2 py-1 rounded-full text-[9px] font-bold ${getRecommendationColor(aiScreening.recommendation)}`}>
                      {aiScreening.recommendation.charAt(0).toUpperCase() + aiScreening.recommendation.slice(1)}
                    </span>
                  )}
                  {aiScreening.confidence && (
                    <span className="px-2 py-1 rounded-full text-[9px] font-bold bg-surface-container text-on-surface-variant">
                      Confidence: {Math.round(aiScreening.confidence * 100)}%
                    </span>
                  )}
                </div>
                {aiScreening.observations && aiScreening.observations.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-on-surface-variant">Key Observations:</p>
                    {aiScreening.observations.slice(0, 3).map((obs, idx) => (
                      <div key={idx} className="text-[10px] text-on-surface/80 bg-surface-container-low p-1.5 rounded">
                        <span className="font-medium text-primary">{obs.criterion}: </span>
                        {obs.observation}
                        {obs.evidence_quotes && obs.evidence_quotes.length > 0 && (
                          <p className="text-[9px] text-on-surface-variant/70 italic mt-0.5">"{obs.evidence_quotes[0]}"</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {aiScreening.unanswered_areas && aiScreening.unanswered_areas.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-amber-600">Unanswered Areas:</p>
                    {aiScreening.unanswered_areas.slice(0, 2).map((area, idx) => (
                      <div key={idx} className="text-[10px] text-amber-600/80 bg-amber-50 p-1.5 rounded">
                        <span className="font-medium">{area.topic}: </span>
                        {area.reason}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <ScreeningAnswers
            answers={answers}
            job={job}
            expandedId={expandedId}
            appId={app.id}
            setExpandedId={setExpandedId}
            screeningQuestionFor={screeningQuestionFor}
            answerText={answerText}
          />
        </>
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