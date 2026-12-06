import React from 'react';
import { formatWhen, STATUS_LABELS } from './pipelineConstants';

export default function StatusHistory({ statusHistory }) {
  return (
    <div>
      <p className="font-bold text-primary mb-1">Status history</p>
      <ul className="space-y-1">
        {(statusHistory || []).map((event) => (
          <li key={event.id} className="text-on-surface-variant">
            <span className={`font-semibold ${event.event_type === 'withdrawal' ? 'text-rose-600' : 'text-primary'}`}>
              {event.event_type === 'withdrawal' ? 'Withdrawn' : (STATUS_LABELS[event.status] || event.status)}
            </span>
            {' · '}{formatWhen(event.at)}
            {event.note ? ` · ${event.note}` : ''}
            {event.withdrawal_reason ? ` · Reason: ${event.withdrawal_reason}` : ''}
            {event.internal_note ? (
              <span className="block text-amber-700">Internal: {event.internal_note}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}