import React, { useState, useMemo } from 'react';
import { AnalysisResult, UserProfile } from '../types';
import { AlertTriangle, CheckCircle, AlertCircle, TrendingUp, Flame, Target, Wand2, ChevronDown, ChevronUp } from 'lucide-react';
import { ResumeHeatmap } from './ResumeHeatmap';
import { SkillGapAnalysis } from './SkillGapAnalysis';
import { OptimizedResume } from './OptimizedResume';

interface AnalysisPaneProps {
  analysis: AnalysisResult | null;
  profile: UserProfile;
  setProfile?: React.Dispatch<React.SetStateAction<UserProfile>>;
  className?: string;
}

export const AnalysisPane: React.FC<AnalysisPaneProps> = ({ analysis, profile, setProfile, className }) => {
  const [activeFeature, setActiveFeature] = useState<'score' | 'heatmap' | 'skillgap' | 'optimize'>('score');

  // Build resume text from profile for child components
  const resumeText = useMemo(() => {
    const parts: string[] = [];
    if (profile.summary) parts.push(profile.summary);
    if (profile.skills) parts.push(profile.skills);
    for (const exp of profile.experience) {
      if (exp.description) parts.push(exp.description);
    }
    for (const proj of profile.projects) {
      if (proj.description) parts.push(proj.description);
    }
    for (const cs of profile.customSections) {
      for (const item of cs.items) {
        if (item.description) parts.push(item.description);
      }
    }
    return parts.join('\n');
  }, [profile]);

  const jobDescription = profile.jobDescription || '';

  const tabs = [
    { id: 'report' as const, label: 'Report', icon: TrendingUp },
    { id: 'heatmap' as const, label: 'Heatmap', icon: Flame },
    { id: 'optimize' as const, label: 'AI Rewrite', icon: Wand2 },
  ];

  if (!analysis && activeFeature === 'score') {
    // Show placeholder for score tab when no analysis yet, but still allow other tabs
  }

  const scoreColor = analysis
    ? analysis.atsScore >= 80
      ? '#22c55e'
      : analysis.atsScore >= 60
      ? '#eab308'
      : '#ef4444'
    : '#94a3b8';

  // Custom SVG Gauge Component
  const ScoreGauge = ({ score, color }: { score: number; color: string }) => {
    const size = 160;
    const strokeWidth = 14;
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (score / 100) * circumference;

    return (
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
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
            stroke={color}
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl font-bold" style={{ color }}>{score}</span>
          <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold mt-1">ATS Score</span>
        </div>
      </div>
    );
  };

  return (
    <div className={`flex flex-col h-full bg-white border-l border-slate-200 overflow-hidden ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-slate-100 bg-slate-50 sticky top-0 z-10">
        <h2 className="text-lg font-bold text-slate-800">Analysis Report</h2>
        <p className="text-xs text-slate-500 mt-0.5">ATS Score, Job Fit & AI Optimization</p>
      </div>

      {/* Tab Navigation */}
      <div className="flex border-b border-slate-200 bg-white sticky top-[61px] z-10 shrink-0">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeFeature === tab.id || (activeFeature === 'score' && tab.id === 'report') || (activeFeature === 'skillgap' && tab.id === 'report');
          return (
            <button
              key={tab.id}
              onClick={() => setActiveFeature(tab.id as any)}
              className={`flex-1 flex flex-col items-center gap-1 py-2.5 px-1 text-[10px] font-semibold uppercase tracking-wider transition-all border-b-2 ${
                isActive
                  ? 'border-blue-500 text-blue-600 bg-blue-50/50'
                  : 'border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-5">
        
        {/* Unified Report Tab */}
        {(activeFeature === 'report' || activeFeature === 'score' || activeFeature === 'skillgap') && (
          <div className="space-y-8">
            
            {/* 1. Job Fit / Skill Gap Section (Live Client-Side) */}
            <div className="bg-slate-50/50 rounded-xl border border-slate-200 p-4">
               <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-700">🎯 Job Fit Analysis</h3>
                    <p className="text-xs text-slate-400">Keyword match against job description</p>
                  </div>
               </div>
               <SkillGapAnalysis resumeText={resumeText} jobDescription={jobDescription} />
            </div>

            {/* 2. ATS Score Section (Server-Side) */}
            <div>
              <div className="mb-4">
                  <h3 className="text-sm font-bold text-slate-700">📊 ATS Score & Feedback</h3>
                  <p className="text-xs text-slate-400">Deep analysis of impact, structure, and quality</p>
              </div>

              {!analysis ? (
                <div className="flex flex-col items-center justify-center py-8 text-center bg-white border border-slate-200 border-dashed rounded-xl">
                  <div className="bg-blue-50 p-3 rounded-full mb-3">
                    <TrendingUp size={24} className="text-blue-500" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-800">No Analysis Yet</h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-[200px]">
                    Click "Analyze & Enhance" in the sidebar to get your full ATS report.
                  </p>
                </div>
              ) : (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                  {/* Score Gauge */}
                  <div className="flex flex-col items-center">
                    <ScoreGauge score={analysis.atsScore} color={scoreColor} />
                    
                    <div className="grid grid-cols-3 gap-2 w-full mt-5">
                      <div className="text-center p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <div className="text-[10px] text-slate-500 uppercase font-semibold mb-1">Impact</div>
                        <div className="font-bold text-base text-slate-700">{analysis.sectionScores.impact}</div>
                      </div>
                      <div className="text-center p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <div className="text-[10px] text-slate-500 uppercase font-semibold mb-1">Keywords</div>
                        <div className="font-bold text-base text-slate-700">{analysis.sectionScores.keywords}</div>
                      </div>
                      <div className="text-center p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <div className="text-[10px] text-slate-500 uppercase font-semibold mb-1">Structure</div>
                        <div className="font-bold text-base text-slate-700">{analysis.sectionScores.structure}</div>
                      </div>
                    </div>
                  </div>

                  {/* Critical Issues */}
                  {analysis.criticalIssues.length > 0 && (
                    <div>
                      <h3 className="font-bold text-red-600 flex items-center gap-2 mb-2 text-sm">
                        <AlertCircle size={16} /> Critical Issues
                      </h3>
                      <ul className="space-y-1.5">
                        {analysis.criticalIssues.map((issue, idx) => (
                          <li key={idx} className="bg-red-50 text-red-800 text-xs p-2.5 rounded-lg border border-red-100 flex gap-2 items-start">
                            <span className="mt-1.5 block min-w-[5px] w-[5px] h-[5px] rounded-full bg-red-400" />
                            <span className="flex-1">{issue}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* AI Feedback */}
                  <div>
                    <h3 className="font-bold text-blue-600 flex items-center gap-2 mb-2 text-sm">
                      <CheckCircle size={16} /> AI Feedback
                    </h3>
                    <ul className="space-y-1.5">
                      {analysis.overallFeedback.map((fb, idx) => (
                        <li key={idx} className="bg-blue-50 text-slate-700 text-xs p-2.5 rounded-lg border border-blue-100 flex gap-2 items-start">
                          <span className="mt-1.5 block min-w-[5px] w-[5px] h-[5px] rounded-full bg-blue-400" />
                          <span className="flex-1">{fb}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Heatmap Tab */}
        {activeFeature === 'heatmap' && (
          <div>
            <div className="mb-4">
              <h3 className="text-sm font-bold text-slate-700 mb-1">Resume Bullet Heatmap</h3>
              <p className="text-xs text-slate-400">Each bullet is scored for ATS strength based on metrics, action verbs, length, and vague phrases.</p>
            </div>
            <ResumeHeatmap resumeText={resumeText} />
          </div>
        )}

        {/* Optimized Resume Tab */}
        {activeFeature === 'optimize' && (
          <div>
            <div className="mb-4">
              <h3 className="text-sm font-bold text-slate-700 mb-1">AI-Optimized Resume</h3>
              <p className="text-xs text-slate-400">Uses AI to rewrite weak bullets, insert missing keywords, and strengthen impact.</p>
            </div>
            <OptimizedResume originalResume={resumeText} jobDescription={jobDescription} profile={profile} setProfile={setProfile} />
          </div>
        )}
      </div>
    </div>
  );
};