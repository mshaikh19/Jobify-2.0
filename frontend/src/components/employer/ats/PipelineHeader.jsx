import React from 'react';
import CustomSelect from '../../../components/CustomSelect';

export default function PipelineHeader({
  applications,
  uniqueRoles,
  selectedRoleFilter,
  onRoleFilterChange,
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-container-high/60">
      <div>
        <span className="font-label-caps text-xs uppercase text-secondary font-bold tracking-widest">
          Enterprise ATS Pipeline
        </span>
        <h1 className="font-headline-lg text-2xl sm:text-3xl text-primary font-bold mt-1">
          Recruiter Kanban Stage Board
        </h1>
        <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
          Drag candidates across stages or click a card to submit scorecards, notes, and tasks.
          Advance candidates across the stages configured on each requisition and review their screening answers.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <label className="text-xs font-bold text-on-surface-variant">Requisition:</label>
        <CustomSelect
          value={selectedRoleFilter}
          onChange={onRoleFilterChange}
          placeholder="All Active Roles"
          options={[
            { value: 'all', label: `All Active Roles (${applications.length})` },
            ...uniqueRoles.map(role => ({ value: role, label: role })),
          ]}
        />
      </div>
    </div>
  );
}