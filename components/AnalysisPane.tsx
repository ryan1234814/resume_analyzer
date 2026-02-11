import React from 'react';
import { AnalysisResult } from '../types';
import { AlertTriangle, CheckCircle, AlertCircle, TrendingUp } from 'lucide-react';

interface AnalysisPaneProps {
  analysis: AnalysisResult | null;
  className?: string;
}

export const AnalysisPane: React.FC<AnalysisPaneProps> = ({ analysis, className }) => {
  if (!analysis) {
    return (
      <div className={`flex flex-col items-center justify-center h-full bg-white p-8 text-center border-l border-slate-200 ${className}`}>
        <div className="bg-blue-50 p-4 rounded-full mb-4">
          <TrendingUp size={32} className="text-blue-500" />
        </div>
        <h3 className="text-lg font-bold text-slate-800">Ready to Analyze</h3>
        <p className="text-sm text-slate-500 mt-2 max-w-xs">
          Fill in your details and click "Analyze & Enhance" to get your ATS score, XYZ bullet improvements, and a tailored cover letter.
        </p>
      </div>
    );
  }

  const scoreColor = analysis.atsScore >= 80 ? '#22c55e' : analysis.atsScore >= 60 ? '#eab308' : '#ef4444';
  
  // Custom SVG Gauge Component
  const ScoreGauge = ({ score, color }: { score: number; color: string }) => {
    const size = 180;
    const strokeWidth = 15;
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (score / 100) * circumference;

    return (
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          {/* Background Circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#f1f5f9"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          {/* Progress Circle */}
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
          <span className="text-5xl font-bold" style={{ color }}>{score}</span>
          <span className="text-xs text-slate-500 uppercase tracking-wider font-bold mt-1">ATS Score</span>
        </div>
      </div>
    );
  };

  return (
    <div className={`flex flex-col h-full bg-white border-l border-slate-200 overflow-y-auto ${className}`}>
      <div className="p-6 border-b border-slate-100 bg-slate-50 sticky top-0 z-10">
        <h2 className="text-xl font-bold text-slate-800">Analysis Report</h2>
        <p className="text-sm text-slate-500">ATS Score & Feedback</p>
      </div>

      <div className="p-6 space-y-8">
        {/* Score Section */}
        <div className="flex flex-col items-center">
          <ScoreGauge score={analysis.atsScore} color={scoreColor} />
          
          <div className="grid grid-cols-3 gap-2 w-full mt-6">
            <div className="text-center p-2 bg-slate-50 rounded border border-slate-100">
              <div className="text-xs text-slate-500 uppercase font-semibold mb-1">Impact</div>
              <div className="font-bold text-lg text-slate-700">{analysis.sectionScores.impact}</div>
            </div>
            <div className="text-center p-2 bg-slate-50 rounded border border-slate-100">
              <div className="text-xs text-slate-500 uppercase font-semibold mb-1">Keywords</div>
              <div className="font-bold text-lg text-slate-700">{analysis.sectionScores.keywords}</div>
            </div>
            <div className="text-center p-2 bg-slate-50 rounded border border-slate-100">
              <div className="text-xs text-slate-500 uppercase font-semibold mb-1">Structure</div>
              <div className="font-bold text-lg text-slate-700">{analysis.sectionScores.structure}</div>
            </div>
          </div>
        </div>

        {/* Critical Issues */}
        {analysis.criticalIssues.length > 0 && (
          <div>
            <h3 className="font-bold text-red-600 flex items-center gap-2 mb-3">
              <AlertCircle size={18} /> Critical Issues
            </h3>
            <ul className="space-y-2">
              {analysis.criticalIssues.map((issue, idx) => (
                <li key={idx} className="bg-red-50 text-red-800 text-sm p-3 rounded border border-red-100 flex gap-2 items-start">
                  <span className="mt-1.5 block min-w-[6px] w-[6px] h-[6px] rounded-full bg-red-400"></span>
                  <span className="flex-1">{issue}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Improvement Suggestions */}
        <div>
          <h3 className="font-bold text-blue-600 flex items-center gap-2 mb-3">
            <CheckCircle size={18} /> AI Feedback
          </h3>
          <ul className="space-y-2">
            {analysis.overallFeedback.map((fb, idx) => (
              <li key={idx} className="bg-blue-50 text-slate-700 text-sm p-3 rounded border border-blue-100 flex gap-2 items-start">
                 <span className="mt-1.5 block min-w-[6px] w-[6px] h-[6px] rounded-full bg-blue-400"></span>
                 <span className="flex-1">{fb}</span>
              </li>
            ))}
          </ul>
        </div>
        
        <div className="bg-yellow-50 border border-yellow-200 rounded p-4 text-xs text-yellow-800 flex gap-2 items-start">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <p>
            Review the "AI Enhanced" toggle in the preview pane to see how your experience bullets have been rewritten using the XYZ formula (Action + Number + Result).
          </p>
        </div>
      </div>
    </div>
  );
};