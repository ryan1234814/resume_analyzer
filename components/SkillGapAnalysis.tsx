import React, { useMemo } from 'react';
import { analyzeSkillGap, SkillGapResult } from '../utils/resumeScoring';
import { Target, CheckCircle, XCircle } from 'lucide-react';

interface SkillGapAnalysisProps {
  resumeText: string;
  jobDescription: string;
}

export const SkillGapAnalysis: React.FC<SkillGapAnalysisProps> = ({
  resumeText,
  jobDescription,
}) => {
  const result: SkillGapResult | null = useMemo(() => {
    if (!resumeText || !jobDescription) return null;
    return analyzeSkillGap(resumeText, jobDescription);
  }, [resumeText, jobDescription]);

  if (!result) {
    return (
      <div className="text-center py-6 text-slate-400 text-sm">
        <Target size={24} className="mx-auto mb-2 opacity-40" />
        Enter both resume and job description to see skill gap analysis.
      </div>
    );
  }

  const percentColor =
    result.matchPercentage >= 75
      ? 'text-emerald-600'
      : result.matchPercentage >= 50
      ? 'text-amber-600'
      : 'text-red-600';

  const percentBg =
    result.matchPercentage >= 75
      ? 'from-emerald-500 to-emerald-600'
      : result.matchPercentage >= 50
      ? 'from-amber-500 to-amber-600'
      : 'from-red-500 to-red-600';

  // Donut chart SVG
  const size = 120;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (result.matchPercentage / 100) * circumference;

  return (
    <div className="space-y-5">
      {/* Match Score */}
      <div className="flex items-center gap-4">
        <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="transform -rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke="#f1f5f9"
              strokeWidth={strokeWidth}
              fill="transparent"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke="url(#skillGradient)"
              strokeWidth={strokeWidth}
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
              className="transition-all duration-1000 ease-out"
            />
            <defs>
              <linearGradient id="skillGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={result.matchPercentage >= 75 ? '#10b981' : result.matchPercentage >= 50 ? '#f59e0b' : '#ef4444'} />
                <stop offset="100%" stopColor={result.matchPercentage >= 75 ? '#059669' : result.matchPercentage >= 50 ? '#d97706' : '#dc2626'} />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-2xl font-bold ${percentColor}`}>{result.matchPercentage}%</span>
            <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Match</span>
          </div>
        </div>
        <div>
          <h4 className="text-sm font-bold text-slate-700">🎯 Job Match Score</h4>
          <p className="text-xs text-slate-500 mt-0.5">
            {result.matchedSkills.length} of {result.matchedSkills.length + result.missingSkills.length} skills found
          </p>
        </div>
      </div>

      {/* Matched Skills */}
      {result.matchedSkills.length > 0 && (
        <div>
          <h4 className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <CheckCircle size={13} /> Matched Skills
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {result.matchedSkills.slice(0, 20).map((skill, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-200"
              >
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Missing Skills */}
      {result.missingSkills.length > 0 && (
        <div>
          <h4 className="text-xs font-bold text-red-600 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <XCircle size={13} /> Missing Skills
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {result.missingSkills.slice(0, 20).map((skill, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 text-[11px] font-semibold bg-red-100 text-red-700 px-2.5 py-1 rounded-full border border-red-200"
              >
                <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
