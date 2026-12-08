import React, { useState } from 'react';
import { useToast } from '@/context/ToastContext';
import CustomSelect from '@/components/CustomSelect';
import { screeningAPI } from '@/services/api';

const RECOMMENDATION_LABELS = {
  advance: 'Advance',
  hold: 'Hold',
  reject: 'Reject',
  review: 'Review Required',
};

const RECOMMENDATION_COLORS = {
  advance: 'bg-green-100 text-green-700',
  hold: 'bg-amber-100 text-amber-700',
  reject: 'bg-rose-100 text-rose-700',
  review: 'bg-blue-100 text-blue-700',
};

export default function ScreeningReportCard({ 
  report, 
  onApprove, 
  onReject, 
  onOverride, 
  onRegenerate 
}) {
  const { showSuccess, showError } = useToast();
  const [overriding, setOverriding] = useState(false);
  const [overrideData, setOverrideData] = useState({});
  const [regenerating, setRegenerating] = useState(false);

  const handleApprove = async () => {
    try {
      await onApprove(report.application_id);
    } catch (err) {
      showError('Failed to approve');
    }
  };

  const handleReject = async () => {
    const reason = prompt('Please provide a reason for rejection:');
    if (!reason) return;
    try {
      await onReject(report.application_id, reason);
    } catch (err) {
      showError('Failed to reject');
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      await onRegenerate(report.application_id);
    } catch (err) {
      showError('Failed to regenerate');
    } finally {
      setRegenerating(false);
    }
  };

  const handleOverrideSubmit = async () => {
    const overridden_fields = overrideData.overridden_fields || {};
    if (!Object.keys(overridden_fields).length && !overrideData.notes?.trim()) {
      showError('Choose a recommendation or add a note before saving the override');
      return;
    }
    try {
      await onOverride(report.application_id, overrideData);
      setOverriding(false);
      setOverrideData({});
    } catch (err) {
      showError('Failed to override');
    }
  };

  const formatDate = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
  };

  const getScoreColor = (score) => {
    if (score >= 0.8) return 'text-green-600';
    if (score >= 0.6) return 'text-amber-600';
    return 'text-rose-600';
  };

  return (
    <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high overflow-hidden">
      {/* Header */}
      <div className="p-4 sm:p-6 border-b border-surface-container-high">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-headline-sm text-lg font-bold text-primary">
              AI Screening Report
            </h3>
            {report.candidate_name && (
              <p className="text-sm font-semibold text-on-surface mt-0.5">
                {report.candidate_name}
                {report.job_title ? <span className="font-normal text-on-surface-variant"> · {report.job_title}</span> : null}
              </p>
            )}
            <div className="flex items-center gap-2 mt-1 text-xs text-on-surface-variant">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${RECOMMENDATION_COLORS[report.recommendation]}`}>
                <span className="material-symbols-outlined text-sm">
                  {report.recommendation === 'advance' ? 'trending_up' : 
                   report.recommendation === 'hold' ? 'pause' :
                   report.recommendation === 'reject' ? 'cancel' : 'help'}
                </span>
                {RECOMMENDATION_LABELS[report.recommendation]}
              </span>
              <span className="text-on-surface-variant/60">|</span>
              <span className={`font-mono font-semibold ${report.overall_score >= 0.8 ? 'text-green-600' : report.overall_score >= 0.6 ? 'text-amber-600' : 'text-rose-600'}`}>
                Score: {(report.overall_score * 100).toFixed(0)}%
              </span>
              <span className="text-on-surface-variant/60">|</span>
              <span className="font-mono text-xs">
                Confidence: {(report.confidence * 100).toFixed(0)}%
              </span>
              {String(report.status || '').toLowerCase() === 'overridden' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-xs font-bold">
                  <span className="material-symbols-outlined text-[10px]">edit</span>
                  Overridden
                </span>
              )}
              {report.review_outcome === 'approved' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                  <span className="material-symbols-outlined text-[10px]">check_circle</span>
                  Approved
                </span>
              )}
              {report.review_outcome === 'rejected' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-bold">
                  <span className="material-symbols-outlined text-[10px]">cancel</span>
                  Rejected
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="p-4 sm:p-6 bg-amber-50 border-b border-amber-200/50">
        <p className="text-xs text-amber-800 flex items-start gap-2">
          <span className="material-symbols-outlined text-amber-600 shrink-0 mt-0.5">info</span>
          <span>{report.disclaimer}</span>
        </p>
      </div>

      {/* Overall Assessment */}
      <div className="p-4 sm:p-6 border-b border-surface-container-high/50">
        <h4 className="font-bold text-on-surface mb-3 flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">assessment</span>
          Overall Assessment
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-surface-container-low rounded-xl p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Overall Score</p>
            <div className="flex items-baseline gap-2">
              <span className={`font-headline-lg font-bold ${report.overall_score >= 0.8 ? 'text-green-600' : report.overall_score >= 0.6 ? 'text-amber-600' : 'text-rose-600'}`}>
                {(report.overall_score * 100).toFixed(0)}%
              </span>
              <span className="text-xs text-on-surface-variant">Confidence: {(report.confidence * 100).toFixed(0)}%</span>
            </div>
            <div className="mt-2 h-2 bg-surface-container-high rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-500 ${report.overall_score >= 0.8 ? 'bg-green-500' : report.overall_score >= 0.6 ? 'bg-amber-500' : 'bg-rose-500'}`}
                style={{ width: `${report.overall_score * 100}%` }}
              ></div>
            </div>
          </div>
          <div className="bg-surface-container-low rounded-xl p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Confidence</p>
            <div className="font-headline-lg font-bold text-primary">
              {(report.confidence * 100).toFixed(0)}%
            </div>
          </div>
          <div className="bg-surface-container-low rounded-xl p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Recommendation</p>
            <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ${RECOMMENDATION_COLORS[report.recommendation]}`}>
              <span className="material-symbols-outlined text-sm">
                {report.recommendation === 'advance' ? 'trending_up' : 
                 report.recommendation === 'hold' ? 'pause' :
                 report.recommendation === 'reject' ? 'cancel' : 'help'}
              </span>
              <span className="font-bold capitalize">{RECOMMENDATION_LABELS[report.recommendation]}</span>
            </div>
          </div>
      </div>
      </div>

      {/* Criteria Observations & Unanswered Areas */}
      <div className="space-y-4">
        {/* Criteria Observations */}
        <div className="p-4 sm:p-6 border-b border-surface-container-high/50">
          <h4 className="font-bold text-on-surface mb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">fact_check</span>
            Criteria Observations
          </h4>
          {report.observations.length === 0 ? (
            <p className="text-sm text-on-surface-variant text-center py-4">No observations generated.</p>
          ) : (
            <div className="space-y-3">
              {report.observations.map((obs, idx) => (
                <div key={idx} className="bg-surface-container-low rounded-xl p-4 border border-surface-container-high/50">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-on-surface">{obs.criterion}</span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-bold">
                          Score: {(obs.score * 100).toFixed(0)}%
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold">
                          Confidence: {(obs.confidence * 100).toFixed(0)}%
                        </span>
                      </div>
                      <p className="text-sm text-on-surface-variant mt-1">{obs.observation}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-on-surface-variant/60">Confidence: {(obs.confidence * 100).toFixed(0)}%</span>
                    </div>
                  </div>
                  <div className="mt-3 p-3 bg-surface-container-high/30 rounded-lg">
                    <p className="text-xs font-bold text-on-surface-variant mb-1">Evidence from candidate responses:</p>
                    <ul className="space-y-1 ml-4 list-disc">
                      {obs.evidence_quotes.map((quote, qIdx) => (
                        <li key={qIdx} className="text-xs text-on-surface-variant/80 italic max-h-20 overflow-hidden text-ellipsis">
                          "{quote}"
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Unanswered Areas */}
        {report.unanswered_areas.length > 0 && (
          <div className="p-4 sm:p-6 border-b border-surface-container-high/50">
            <h4 className="font-bold text-on-surface mb-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-600">help_outline</span>
              Unanswered Areas &amp; Gaps
            </h4>
            <div className="space-y-2">
              {report.unanswered_areas.map((area, idx) => (
                <div key={idx} className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <p className="font-medium text-amber-800">{area.topic}</p>
                  <p className="text-xs text-amber-700 mt-1">{area.reason}</p>
                  {area.suggested_follow_up && (
                    <p className="text-xs text-amber-600 mt-2 font-medium">
                      Suggested follow-up: {area.suggested_follow_up}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Uncertainty Areas */}
        {report.uncertainty_areas.length > 0 && (
          <div className="p-4 sm:p-6 border-b border-surface-container-high/50">
            <h4 className="font-bold text-on-surface mb-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-rose-600">warning</span>
              Areas of Uncertainty
            </h4>
            <ul className="space-y-1">
              {report.uncertainty_areas.map((area, idx) => (
                <li key={idx} className="bg-rose-50 border border-rose-200 rounded-xl p-3">
                  <p className="text-xs text-rose-700">{area}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="p-4 sm:p-6 border-t border-surface-container-high space-y-4">
        {overriding && (
          <div className="rounded-xl border border-surface-container-high bg-surface-container-low p-4 space-y-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Override recommendation
              </label>
              <CustomSelect
                value={overrideData.overridden_fields?.recommendation || report.recommendation || 'review'}
                onChange={(value) =>
                  setOverrideData((prev) => ({
                    ...prev,
                    overridden_fields: { ...(prev.overridden_fields || {}), recommendation: value },
                  }))
                }
                options={Object.entries(RECOMMENDATION_LABELS).map(([value, label]) => ({ value, label }))}
                bordered
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Recruiter note
              </label>
              <textarea
                value={overrideData.notes || ''}
                onChange={(e) => setOverrideData((prev) => ({ ...prev, notes: e.target.value }))}
                rows={3}
                maxLength={1000}
                placeholder="Explain why the AI recommendation is being adjusted…"
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high bg-surface-container-lowest"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setOverriding(false);
                  setOverrideData({});
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-surface-container-high text-xs font-bold text-primary hover:bg-surface-container transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleOverrideSubmit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 transition-colors"
              >
                <span className="material-symbols-outlined text-sm">save</span>
                Save Override
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleReject}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-rose-200 text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <span className="material-symbols-outlined text-sm">cancel</span>
            Reject
          </button>
          <button
            type="button"
            onClick={handleApprove}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors"
          >
            <span className="material-symbols-outlined text-sm">check_circle</span>
            Approve
          </button>
          <button
            type="button"
            onClick={() => report.can_regenerate && handleRegenerate()}
            disabled={regenerating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-surface-container-high text-xs font-bold text-primary hover:bg-surface-container transition-colors disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-sm">refresh</span>
            Regenerate
          </button>
          {report.can_override && !overriding && (
            <button
              type="button"
              onClick={() => setOverriding(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-surface-container-high text-xs font-bold text-primary hover:bg-surface-container transition-colors"
            >
              <span className="material-symbols-outlined text-sm">edit</span>
              Override
            </button>
          )}
        </div>
      </div>
    </div>
  );
}