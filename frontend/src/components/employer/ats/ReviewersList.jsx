import React from 'react';

export default function ReviewersList({ reviewers }) {
  if (!reviewers?.length) {
    return (
      <div>
        <p className="font-bold text-primary mb-1">Assigned reviewers</p>
        <p className="text-on-surface-variant">No reviewers assigned.</p>
      </div>
    );
  }

  return (
    <div>
      <p className="font-bold text-primary mb-1">Assigned reviewers</p>
      <ul className="space-y-1">
        {reviewers.map((reviewer) => (
          <li key={`${reviewer.email || reviewer.name}`} className="text-on-surface-variant">
            <span className="font-semibold text-primary">{reviewer.name}</span>
            {reviewer.role_label ? ` · ${reviewer.role_label}` : ''}
            {reviewer.email ? ` · ${reviewer.email}` : ''}
          </li>
        ))}
      </ul>
    </div>
  );
}