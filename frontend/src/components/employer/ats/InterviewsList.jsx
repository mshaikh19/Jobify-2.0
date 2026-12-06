import React from 'react';
import { formatWhen } from './pipelineConstants';

export default function InterviewsList({ interviews, app, onApplicationUpdated }) {
  if (!interviews?.length) {
    return (
      <div>
        <p className="font-bold text-primary mb-1">Interviews</p>
        <p className="text-on-surface-variant">No interviews scheduled.</p>
      </div>
    );
  }

  return (
    <div>
      <p className="font-bold text-primary mb-1">Interviews</p>
      <ul className="space-y-2">
        {interviews.map((interview) => (
          <li key={interview.id} className="p-2 rounded-lg bg-surface-container-low space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-primary">
                {interview.stage_name || 'Interview'} · {interview.status}
              </span>
              <span>{formatWhen(interview.scheduled_at)}</span>
            </div>
            <p className="text-on-surface-variant">
              {interview.duration_minutes}m · {interview.mode}
              {interview.location ? ` · ${interview.location}` : ''}
            </p>
            {interview.candidate_slots?.length > 0 && (
              <p>Candidate availability: {interview.candidate_slots.map(formatWhen).join(' · ')}</p>
            )}
            {interview.candidate_message && (
              <p className="italic">&quot;{interview.candidate_message}&quot;</p>
            )}
            {interview.status === 'proposed' && interview.candidate_slots?.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const { applicationsAPI } = await import('../../../services/api');
                    const res = await applicationsAPI.updateInterview(app.id, interview.id, {
                      scheduled_at: interview.candidate_slots[0],
                      status: 'scheduled',
                    });
                    onApplicationUpdated?.(res.data);
                  } catch (err) {
                    window.alert(err.response?.data?.detail || 'Could not confirm the interview.');
                  }
                }}
                className="text-[10px] font-bold text-primary hover:underline"
              >
                Confirm first proposed time
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}