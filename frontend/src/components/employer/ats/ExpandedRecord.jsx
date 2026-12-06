import React from 'react';
import { formatWhen, screeningQuestionFor, answerText } from './pipelineConstants';
import ScreeningAnswers from './ScreeningAnswers';
import ReviewersList from './ReviewersList';
import EvaluationHistory from './EvaluationHistory';
import InterviewsList from './InterviewsList';
import StatusHistory from './StatusHistory';
import RecruiterNote from './RecruiterNote';
import EvaluationForm from './EvaluationForm';
import InterviewForm from './InterviewForm';

export default function ExpandedRecord({
  app,
  job,
  expandedId,
  setExpandedId,
  loadCollaboration,
  handleStageMove,
  stages,
  onApplicationUpdated,
}) {
  const expanded = expandedId === app.id;

  if (!expanded) return null;

  const answers = app.screening_answers || [];

  return (
    <div className="space-y-3 border-t border-surface-container-low pt-2 text-[10px]">
      <div className="grid grid-cols-2 gap-2 text-on-surface-variant">
        <span>Applied: {formatWhen(app.applied_at || app.created_at)}</span>
        <span className="text-right">
          {app.resume_url ? (
            <a href={app.resume_url} target="_blank" rel="noreferrer" className="text-primary font-bold hover:underline">
              Open resume
            </a>
          ) : 'No resume file'}
        </span>
      </div>

      <div className="pt-2 border-t border-surface-container-low flex items-center justify-between text-[10px] gap-2">
        <button
          type="button"
          onClick={() => loadCollaboration(app)}
          className="text-primary font-bold hover:underline"
        >
          Review & Notes
        </button>
        <select
          value={app.status}
          onChange={(e) => handleStageMove(app.id, e.target.value)}
          className="px-2 py-1 rounded-md bg-surface-container-low border border-surface-container-high text-[10px] font-bold text-primary"
        >
          {stages.map(s => <option key={s.key} value={s.key}>{s.name}</option>)}
        </select>
      </div>

      <ScreeningAnswers
        answers={answers}
        job={job}
        expandedId={expandedId}
        appId={app.id}
        setExpandedId={setExpandedId}
        screeningQuestionFor={screeningQuestionFor}
        answerText={answerText}
      />

      <ReviewersList reviewers={app.reviewers} />
      <EvaluationHistory feedback={app.feedback} />
      <InterviewsList interviews={app.interviews} app={app} onApplicationUpdated={onApplicationUpdated} />
      <StatusHistory statusHistory={app.status_history} />
      <RecruiterNote note={app.recruiter_notes} />

      <EvaluationForm app={app} onSaved={onApplicationUpdated} />
      {app.status === 'interviewing' && (
        <InterviewForm app={app} onSaved={onApplicationUpdated} />
      )}
    </div>
  );
}