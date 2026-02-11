import React, { useState, useCallback } from 'react';
import { analyzeSkillGap } from '../utils/resumeScoring';
import { Wand2, ToggleLeft, ToggleRight, ArrowRight, Sparkles, RefreshCw, Check, AlertCircle } from 'lucide-react';
import { UserProfile } from '../types';

interface OptimizedResumeProps {
  originalResume: string;
  jobDescription: string;
  profile?: UserProfile;
  setProfile?: React.Dispatch<React.SetStateAction<UserProfile>>;
}

export const OptimizedResume: React.FC<OptimizedResumeProps> = ({
  originalResume,
  jobDescription,
  profile,
  setProfile,
}) => {
  const [optimizedText, setOptimizedText] = useState<string>('');
  const [structuredData, setStructuredData] = useState<Partial<UserProfile> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showBefore, setShowBefore] = useState(false);
  const [beforeMatch, setBeforeMatch] = useState<number>(0);
  const [afterMatch, setAfterMatch] = useState<number>(0);
  const [isApplied, setIsApplied] = useState(false);

  const canOptimize = originalResume && jobDescription;

  const handleOptimize = useCallback(async () => {
    if (!canOptimize) return;

    setIsLoading(true);
    setError(null);
    setIsApplied(false);

    try {
      // Compute before match
      const gapBefore = analyzeSkillGap(originalResume, jobDescription);
      setBeforeMatch(gapBefore.matchPercentage);

      // Prepare payload - if we have structured profile, send it, otherwise just strings
      const payload: any = {
        originalResume,
        jobDescription,
        missingSkills: gapBefore.missingSkills,
      };

      if (profile) {
        // Send a cleaned version of profile to avoid circular refs or huge payloads if needed
        // but typically just sending it is fine
        payload.profile = {
            ...profile,
            experience: profile.experience.map(({ refinedBullets, ...rest }) => rest), // simplify
        };
      }

      const response = await fetch('/api/optimize-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Server error: ${response.status}`);
      }

      const data = await response.json();
      const rewrittenText = data.optimizedResume || '';
      
      setOptimizedText(rewrittenText);
      setStructuredData(data.structuredData || null);

      // Compute after match
      const gapAfter = analyzeSkillGap(rewrittenText, jobDescription);
      setAfterMatch(gapAfter.matchPercentage);
    } catch (err: any) {
      setError(err.message || 'Optimization failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [originalResume, jobDescription, canOptimize, profile]);

  const handleApply = () => {
    if (!setProfile || !structuredData) return;

    if (window.confirm("This will replace your current resume content with the AI optimized version. Continue?")) {
        setProfile(prev => ({
            ...prev,
            ...structuredData,
            // Ensure we don't lose IDs if the AI returned them, or if we need to map them back
            // The backend should return data structure compatible with UserProfile
        }));
        setIsApplied(true);
        // Switch to preview tab on mobile if needed, or just alert?
        // Let's just give visual feedback
    }
  };

  if (!canOptimize) {
    return (
      <div className="text-center py-6 text-slate-400 text-sm">
        <Wand2 size={24} className="mx-auto mb-2 opacity-40" />
        Enter both resume and job description to generate an optimized version.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Generate / Regenerate Button */}
      {!optimizedText && !isLoading && (
        <button
          onClick={handleOptimize}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-xl shadow-lg shadow-blue-200 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Sparkles size={18} />
          Generate Optimized Resume
        </button>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="flex flex-col items-center justify-center py-10 space-y-3">
          <div className="relative">
            <div className="w-16 h-16 rounded-full border-4 border-slate-100 border-t-blue-500 animate-spin" />
            <Wand2 size={20} className="absolute inset-0 m-auto text-blue-600" />
          </div>
          <p className="text-sm font-medium text-slate-600">AI is rewriting your resume...</p>
          <p className="text-xs text-slate-400">Strengthening bullets & incorporating keywords</p>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 flex gap-2 items-start">
          <AlertCircle size={16} className="mt-0.5" />
          <div>
            <p>{error}</p>
            <button
                onClick={handleOptimize}
                className="block mt-1 text-xs font-medium text-red-600 underline hover:text-red-800"
            >
                Try Again
            </button>
          </div>
        </div>
      )}

      {/* Results */}
      {optimizedText && !isLoading && (
        <>
          {/* Improvement Delta */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                <Sparkles size={18} className="text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">Match Improvement</p>
                <p className="text-xs text-slate-500">Before → After optimization</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-lg font-bold">
              <span className="text-slate-500">{beforeMatch}%</span>
              <ArrowRight size={18} className="text-blue-500" />
              <span className="text-emerald-600">{afterMatch}%</span>
            </div>
          </div>

          {/* Toggle */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => setShowBefore(!showBefore)}
              className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors"
            >
              {showBefore ? (
                <ToggleLeft size={24} className="text-slate-400" />
              ) : (
                <ToggleRight size={24} className="text-blue-500" />
              )}
              {showBefore ? 'Showing: BEFORE' : 'Showing: AFTER'}
            </button>
            <button
              onClick={handleOptimize}
              className="flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-full transition-colors"
            >
              <RefreshCw size={12} />
              Regenerate
            </button>
          </div>

          {/* Apply Button */}
          {structuredData && setProfile && !showBefore && (
             <button
                onClick={handleApply}
                disabled={isApplied}
                className={`w-full flex items-center justify-center gap-2 py-2 px-4 mt-2 rounded-lg font-semibold transition-all shadow-sm ${
                    isApplied 
                    ? 'bg-green-100 text-green-700 border border-green-200' 
                    : 'bg-emerald-600 text-white hover:bg-emerald-700 hover:shadow-md'
                }`}
             >
                {isApplied ? <Check size={18} /> : <Sparkles size={18} />}
                {isApplied ? "Applied to Resume" : "Apply to Resume Builder"}
             </button>
          )}

          {/* Content */}
          <div className={`rounded-xl border p-4 max-h-[400px] overflow-y-auto text-sm leading-relaxed whitespace-pre-wrap transition-all duration-300 mt-3 ${
            showBefore
              ? 'bg-slate-50 border-slate-200 text-slate-600'
              : 'bg-white border-blue-200 text-slate-800 shadow-sm'
          }`}>
            {showBefore ? (
              <>
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-2">
                  Original Resume
                </div>
                {originalResume}
              </>
            ) : (
              <>
                <div className="text-[10px] uppercase font-bold text-blue-500 tracking-wider mb-2 flex items-center gap-1">
                  <Sparkles size={10} /> AI Optimized
                </div>
                {optimizedText}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};
