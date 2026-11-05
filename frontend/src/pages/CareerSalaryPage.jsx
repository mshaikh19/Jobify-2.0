import React, { useState, useEffect } from 'react';
import { salaryAPI } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function CareerSalaryPage({ onNavigate }) {
  const { showError } = useToast();
  // API-driven state
  const [tracks, setTracks] = useState([]);
  const [regions, setRegions] = useState([]);
  const [benchmarks, setBenchmarks] = useState([]);
  const [careerLadder, setCareerLadder] = useState([]);

  // Selection state
  const [selectedTrack, setSelectedTrack] = useState('eng_distributed');
  const [selectedLevel, setSelectedLevel] = useState('staff');
  const [selectedRegion, setSelectedRegion] = useState('sf');

  // Offer Evaluator state
  const [offerBase, setOfferBase] = useState('225000');
  const [offerBonus, setOfferBonus] = useState('30000');
  const [offerEquity, setOfferEquity] = useState('60000');
  const [offerAnalysis, setOfferAnalysis] = useState(null);

  // Search in table
  const [tableSearch, setTableSearch] = useState('');

  // Loading states
  const [loading, setLoading] = useState(true);

  // Calculator result
  const [calculator, setCalculator] = useState(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      salaryAPI.tracks().then(r => setTracks(r.data || [])).catch(err => { showError('Failed to load compensation tracks'); setTracks([]); }),
      salaryAPI.regions().then(r => setRegions(r.data || [])).catch(err => { showError('Failed to load salary regions'); setRegions([]); }),
      salaryAPI.benchmarks().then(r => setBenchmarks(r.data || [])).catch(err => { showError('Failed to load salary benchmarks'); setBenchmarks([]); }),
      salaryAPI.careerLadder().then(r => setCareerLadder(r.data || [])).catch(err => { showError('Failed to load career ladder'); setCareerLadder([]); }),
    ]).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    salaryAPI.calculator({ track: selectedTrack, level: selectedLevel, region: selectedRegion })
      .then(res => setCalculator(res.data || null))
      .catch(err => { showError('Failed to calculate salary percentiles'); setCalculator(null); });
  }, [selectedTrack, selectedLevel, selectedRegion, showError]);

  const currentTrack = tracks.find(t => t.id === selectedTrack) || {};
  const currentLevelData = (currentTrack.levels || {})[selectedLevel] || {};
  const currentRegion = regions.find(r => r.id === selectedRegion) || { name: '', factor: 1 };

  const factor = currentRegion.factor || 1;
  const adjP25 = calculator ? calculator.p25 : (currentLevelData.p25 ? Math.round((currentLevelData.p25 * factor) / 1000) * 1000 : 0);
  const adjP50 = calculator ? calculator.p50 : (currentLevelData.p50 ? Math.round((currentLevelData.p50 * factor) / 1000) * 1000 : 0);
  const adjP75 = calculator ? calculator.p75 : (currentLevelData.p75 ? Math.round((currentLevelData.p75 * factor) / 1000) * 1000 : 0);
  const adjP90 = calculator ? calculator.p90 : (currentLevelData.p90 ? Math.round((currentLevelData.p90 * factor) / 1000) * 1000 : 0);

  const filteredBenchmarks = benchmarks.filter(b =>
    !tableSearch ||
    b.role.toLowerCase().includes(tableSearch.toLowerCase()) ||
    b.discipline.toLowerCase().includes(tableSearch.toLowerCase())
  );

  const handleEvaluateOffer = async (e) => {
    e.preventDefault();
    const b = parseFloat(offerBase) || 0;
    const bon = parseFloat(offerBonus) || 0;
    const eq = parseFloat(offerEquity) || 0;
    try {
      const res = await salaryAPI.evaluateOffer({
        base: b,
        bonus: bon,
        equity: eq,
        track: selectedTrack,
        level: selectedLevel,
        region: selectedRegion,
      });
      setOfferAnalysis(res.data);
    } catch (err) {
      showError('Offer evaluation failed. Please check your inputs and try again.');
      setOfferAnalysis(null);
    }
  };

  if (loading) {
    return (
      <div className="w-full pt-24 pb-16 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
        <div className="flex items-center justify-center h-96">
          <span className="material-symbols-outlined text-3xl text-secondary-container animate-spin">cloud</span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full pt-24 pb-16 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10 animate-fadeIn">
      {/* Top Hero Section */}
      <div className="bg-primary-container text-on-primary rounded-3xl p-8 sm:p-10 relative overflow-hidden shadow-xl">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/20 text-secondary-container text-xs font-bold uppercase tracking-wider mb-3">
            <span className="material-symbols-outlined text-sm">query_stats</span> Verified Market Intelligence
          </div>
          <h1 className="font-headline-lg text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight">
            Career & Salary Intelligence
          </h1>
          <p className="text-on-primary-container text-sm sm:text-base mt-2 leading-relaxed">
            Real compensation percentiles, equity dilution models, and executive career ladder blueprints from verified market data.
          </p>

          <div className="flex flex-wrap items-center gap-4 mt-6 text-xs text-on-primary font-medium">
            <div className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-secondary-container text-sm">check_circle</span>
              <span>Backend-Driven Market Data</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-secondary-container text-sm">check_circle</span>
              <span>No Recruiter Discovery Gatekeeping</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-secondary-container text-sm">check_circle</span>
              <span>Live Region Adjustments</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Compensation Explorer Tool */}
      <div className="bg-surface-container-lowest rounded-3xl p-6 sm:p-8 border border-surface-container-high/80 shadow-md space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-surface-container-low">
          <div>
            <span className="text-[10px] uppercase font-bold text-secondary tracking-widest block">Interactive Calculator</span>
            <h2 className="font-headline-sm text-xl font-bold text-primary">Executive Compensation Calculator</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">Customize discipline, seniority ladder, and target metro market.</p>
          </div>
          <div className="px-3 py-1.5 rounded-full bg-secondary-container/20 text-on-secondary-container text-xs font-bold">
            Live Adjusted for: {currentRegion.name}
          </div>
        </div>

        {/* Selector Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Functional Discipline */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">
              Functional Discipline
            </label>
            <select
              value={selectedTrack}
              onChange={(e) => setSelectedTrack(e.target.value)}
              className="w-full p-3 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
            >
              {tracks.map(t => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
          </div>

          {/* Seniority Level */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">
              Seniority Level
            </label>
            <div className="grid grid-cols-4 gap-1 p-1 bg-surface-container-low rounded-xl border border-surface-container-high">
              {Object.keys(currentTrack.levels || {}).map(lvl => (
                <button
                  key={lvl}
                  onClick={() => setSelectedLevel(lvl)}
                  className={`py-2 text-[11px] font-bold rounded-lg transition-colors ${
                    selectedLevel === lvl
                      ? 'bg-primary text-secondary-container shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Region */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">
              Target Metro Location
            </label>
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="w-full p-3 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
            >
              {regions.map(r => (
                <option key={r.id} value={r.id}>{r.name} ({Math.round(r.factor * 100)}x)</option>
              ))}
            </select>
          </div>
        </div>

        {/* Calculated Percentile Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          <div className="p-5 rounded-2xl bg-surface-container-low border border-surface-container-high/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block">25th Percentile</span>
            <div className="text-xl sm:text-2xl font-bold text-primary mt-1">${adjP25.toLocaleString()}</div>
            <span className="text-[11px] text-on-surface-variant mt-1 block">Entry for this tier</span>
          </div>

          <div className="p-5 rounded-2xl bg-secondary-container/20 border border-secondary-container/60 shadow-xs relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block">Median (50th %ile)</span>
              <span className="material-symbols-outlined text-secondary text-base">star</span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-primary mt-1">${adjP50.toLocaleString()}</div>
            <span className="text-[11px] text-secondary font-bold mt-1 block">Market Benchmark</span>
          </div>

          <div className="p-5 rounded-2xl bg-surface-container-low border border-surface-container-high/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block">75th Percentile</span>
            <div className="text-xl sm:text-2xl font-bold text-primary mt-1">${adjP75.toLocaleString()}</div>
            <span className="text-[11px] text-on-surface-variant mt-1 block">Competitive tier-1</span>
          </div>

          <div className="p-5 rounded-2xl bg-surface-container-low border border-surface-container-high/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block">90th Percentile</span>
            <div className="text-xl sm:text-2xl font-bold text-primary mt-1">${adjP90.toLocaleString()}</div>
            <span className="text-[11px] text-on-surface-variant mt-1 block">Top-tier leadership</span>
          </div>
        </div>

        {/* Equity & Bonus Auxiliary Data */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-surface-container-low border border-surface-container-high/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-lg">pie_chart</span>
              <span className="text-xs font-bold text-primary">Typical Equity Ownership Bracket:</span>
            </div>
            <span className="text-xs font-extrabold text-secondary">{currentLevelData.equity}</span>
          </div>

          <div className="p-4 rounded-xl bg-surface-container-low border border-surface-container-high/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-lg">monetization_on</span>
              <span className="text-xs font-bold text-primary">Target Annual Bonus / Sign-on:</span>
            </div>
            <span className="text-xs font-extrabold text-primary">{currentLevelData.bonus}</span>
          </div>
        </div>
      </div>

      {/* Offer Evaluator Tool */}
      <div className="bg-surface-container-lowest rounded-3xl p-6 sm:p-8 border border-surface-container-high/80 shadow-md grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Inputs (6 cols) */}
        <div className="lg:col-span-6 space-y-4">
          <div>
            <span className="text-[10px] uppercase font-bold text-secondary tracking-widest block">Executive Self-Audit</span>
            <h2 className="font-headline-sm text-xl font-bold text-primary">Evaluate a Job Offer Package</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Enter your pending or current offer numbers to benchmark against live market percentiles.
            </p>
          </div>

          <form onSubmit={handleEvaluateOffer} className="space-y-3 pt-2">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Base Annual Cash Salary ($)
              </label>
              <input
                type="number"
                value={offerBase}
                onChange={(e) => setOfferBase(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-bold text-primary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  Annual Target Bonus ($)
                </label>
                <input
                  type="number"
                  value={offerBonus}
                  onChange={(e) => setOfferBonus(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-bold text-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  Annualized Equity Value ($)
                </label>
                <input
                  type="number"
                  value={offerEquity}
                  onChange={(e) => setOfferEquity(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-bold text-primary focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              Analyze Offer Against Market Standards
            </button>
          </form>
        </div>

        {/* Right Output Analysis (6 cols) */}
        <div className="lg:col-span-6 bg-surface-container-low rounded-2xl p-6 border border-surface-container-high/60 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-surface-container-high">
            <span className="font-bold text-xs uppercase tracking-wider text-primary">Benchmark Analysis Result</span>
            <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed text-[10px] font-bold">
              Live Market Model
            </span>
          </div>

          {offerAnalysis ? (
            <div className="space-y-4 animate-fadeIn text-xs">
              <div className="flex items-baseline justify-between">
                <span className="text-on-surface-variant font-medium">Total Annual Target Comp (TTC):</span>
                <span className="text-2xl font-black text-primary">${offerAnalysis.total_comp.toLocaleString()}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-container-lowest border border-surface-container-high space-y-1">
                <span className="text-[10px] text-on-surface-variant uppercase font-bold block">Market Decile Ranking:</span>
                <div className="font-bold text-secondary text-sm">{offerAnalysis.percentile}</div>
                <div className="text-[11px] text-on-surface-variant font-medium">{offerAnalysis.grade}</div>
              </div>

              <div className="p-4 rounded-xl bg-surface-container-lowest border border-surface-container-high space-y-1">
                <span className="text-[10px] uppercase font-bold text-primary flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm text-secondary">tips_and_updates</span>
                  Tactical Negotiation Recommendation
                </span>
                <p className="text-[11px] text-on-surface-variant leading-relaxed">{offerAnalysis.tip}</p>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-on-surface-variant space-y-2">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant/40">insights</span>
              <p className="text-xs">Click "Analyze Offer" to calculate your market percentile and tactical leverage.</p>
            </div>
          )}
        </div>
      </div>

      {/* Verified Compensation Matrix Table */}
      <div className="bg-surface-container-lowest rounded-3xl p-6 sm:p-8 border border-surface-container-high/80 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-container-low">
          <div>
            <span className="text-[10px] uppercase font-bold text-secondary tracking-widest block">Executive Payroll Matrix</span>
            <h2 className="font-headline-sm text-lg font-bold text-primary">Verified Compensation Bands</h2>
            <p className="text-xs text-on-surface-variant">Base cash salary percentiles excluding bonus & upfront sign-on</p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-low border border-surface-container-high text-xs">
              <span className="material-symbols-outlined text-sm text-on-surface-variant">search</span>
              <input
                type="text"
                placeholder="Search benchmark role..."
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="bg-transparent text-xs text-on-surface focus:outline-none placeholder:text-outline w-36"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-surface-container-low text-on-surface-variant uppercase tracking-wider text-[10px] font-bold">
              <tr>
                <th className="py-3 px-4">Executive Role Title</th>
                <th className="py-3 px-4">Discipline</th>
                <th className="py-3 px-4">25th %ile</th>
                <th className="py-3 px-4 text-primary font-bold">Median (50th)</th>
                <th className="py-3 px-4">75th %ile</th>
                <th className="py-3 px-4">90th %ile</th>
                <th className="py-3 px-4">Target Equity Band</th>
                <th className="py-3 px-4 text-right">YoY Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-low">
              {filteredBenchmarks.map((row, idx) => (
                <tr key={idx} className="hover:bg-surface-container-low/40">
                  <td className="py-4 px-4 font-bold text-primary">{row.role}</td>
                  <td className="py-4 px-4 text-on-surface-variant">{row.discipline}</td>
                  <td className="py-4 px-4 text-on-surface-variant">{row.p25}</td>
                  <td className="py-4 px-4 font-extrabold text-primary bg-secondary-container/10">{row.p50}</td>
                  <td className="py-4 px-4 text-on-surface-variant">{row.p75}</td>
                  <td className="py-4 px-4 text-primary font-bold">{row.p90}</td>
                  <td className="py-4 px-4 text-secondary font-bold">{row.equity}</td>
                  <td className="py-4 px-4 text-right font-bold text-emerald-600">{row.yoy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Career Ladder Competency Levers */}
      <div className="bg-surface-container-lowest rounded-3xl p-6 sm:p-8 border border-surface-container-high/80 shadow-md space-y-6">
        <div>
          <span className="text-[10px] uppercase font-bold text-secondary tracking-widest block">Seniority Blueprint</span>
          <h2 className="font-headline-sm text-lg font-bold text-primary">Staff vs Principal Promotion Levers</h2>
          <p className="text-xs text-on-surface-variant mt-0.5">What behaviors and organizational leverage command tier-1 compensation brackets?</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {careerLadder.map((level, idx) => (
            <div key={level.id || idx} className="p-6 rounded-2xl bg-surface-container-low border border-surface-container-high/60 space-y-3">
              <span className="px-2.5 py-1 rounded-full bg-primary text-secondary-container text-[10px] font-bold uppercase">
                {level.title}
              </span>
              <h3 className="font-bold text-sm text-primary">{level.band}</h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">{level.description}</p>
              <div className="text-[11px] font-semibold text-primary pt-2 border-t border-surface-container-high">
                Typical Band: {level.typical_base}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
