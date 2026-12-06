import React from 'react';
import { screeningQuestionFor, answerText } from './pipelineConstants';

export default function ScreeningAnswers({
  answers,
  job,
  expandedId,
  appId,
  setExpandedId,
}) {
  if (!answers.length) return null;

  const expanded = expandedId === appId;

  return (
    <div className="rounded-lg border border-surface-container-high/70 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpandedId(expanded ? null : appId)}
        className="w-full flex items-center justify-between gap-2 px-2 py-1.5 bg-surface-container-low text-[10px] font-bold text-primary hover:bg-surface-container transition-colors"
      >
        <span className="inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-sm">quiz</span>
          {answers.length} screening answer{answers.length === 1 ? '' : 's'}
        </span>
        <span className={`material-symbols-outlined text-sm transition-transform ${expanded ? 'rotate-180' : ''}`}>
          expand_more
        </span>
      </button>

      {expanded && (
        <div className="rounded-lg border border-surface-container-high/70 overflow-hidden">
          <p className="px-2 py-1.5 bg-surface-container-low font-bold text-primary">
            Screening answers
          </p>
          <ul className="divide-y divide-surface-container-high/60">
            {answers.map((answer, index) => {
              const question = screeningQuestionFor(job, answer.question_id);
              return (
                <li key={`${answer.question_id || index}`} className="p-2 space-y-0.5">
                  <p className="font-semibold text-on-surface-variant">
                    {question ? question.question : answer.question_id}
                  </p>
                  <p className="text-[11px] text-primary break-words">
                    {answerText(answer) || 'No answer'}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}