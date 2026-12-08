import React from 'react';
import ApplicationCard from './ApplicationCard';

export default function KanbanColumn({
  col,
  colApps,
  draggedAppId,
  setDraggedAppId,
  handleStageMove,
  jobById,
  visibleJobs,
  expandedId,
  setExpandedId,
  updatingId,
  handleStatusChange,
  optionsForStatus,
  onViewProfile,
}) {
  return (
    <div
      key={col.key}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => {
        if (draggedAppId) {
          handleStageMove(draggedAppId, col.key);
          setDraggedAppId(null);
        }
      }}
      className="bg-surface-container-low/70 rounded-2xl p-3 border border-surface-container-high/70 min-h-[500px] flex flex-col"
    >
      <div className="flex items-center justify-between p-2 mb-3 bg-surface-container-lowest rounded-xl border border-surface-container-high/50 shadow-xs">
        <div>
          <span className="font-headline-sm text-xs font-bold text-primary block">{col.name}</span>
          {col.sla_hours && (
            <span className="text-[9px] text-on-surface-variant">SLA: {col.sla_hours}h</span>
          )}
        </div>
        <span className="w-5 h-5 rounded-full bg-surface-container text-on-surface font-bold text-[10px] flex items-center justify-center">
          {colApps.length}
        </span>
      </div>

      <div className="space-y-3 flex-1">
        {colApps.map(app => {
          const job = jobById.get(app.job_id) || visibleJobs.find(j => j.title === app.job_title);

          return (
            <ApplicationCard
              key={app.id}
              app={app}
              job={job}
              expandedId={expandedId}
              setExpandedId={setExpandedId}
              updatingId={updatingId}
              handleStatusChange={handleStatusChange}
              optionsForStatus={optionsForStatus}
              onViewProfile={onViewProfile}
            />
          );
        })}

        {colApps.length === 0 && (
          <div className="h-32 flex items-center justify-center text-[11px] text-on-surface-variant/60 border border-dashed border-surface-container-high rounded-xl">
            Drop candidate here
          </div>
        )}
      </div>
    </div>
  );
}