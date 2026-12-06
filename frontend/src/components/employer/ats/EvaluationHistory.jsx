import React from 'react';
import { formatWhen } from './pipelineConstants';

export default function EvaluationHistory({ feedback }) {
  if (!feedback?.length) {
    return (
      <div>
        <p className="font-bold text-primary mb-1">Evaluation history</p>
        <p className="text-on-surface-variant">No evaluations recorded.</p>
      </div>
    );
  }

  return (
    <div>
      <p className="font-bold text-primary mb-1">Evaluation history</p>
      <ul className="space-y-2">
        {feedback.map((entry) => (
          <li key={entry.id} className="p-2 rounded-lg bg-surface-container-low">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-primary">
                {entry.stage_name || 'Stage'} · {entry.decision}
              </span>
              {entry.score ? <span>{entry.score}/5</span> : null}
            </div>
            {entry.summary && <p className="mt-0.5">{entry.summary}</p>}
            {entry.notes_internal && (
              <p className="mt-1 text-amber-700">
                <span className="font-bold">Internal:</span> {entry.notes_internal}
              </p>
            )}
            <p className="text-on-surface-variant/70 mt-0.5">
              {entry.reviewer_name || 'Reviewer'} · {formatWhen(entry.created_at)}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}