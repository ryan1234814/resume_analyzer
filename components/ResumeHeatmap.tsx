import React, { useMemo } from 'react';
import { scoreResumeBullets, BulletScore } from '../utils/resumeScoring';
import { Flame, TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface ResumeHeatmapProps {
  resumeText: string;
}

const LABEL_CONFIG = {
  strong: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-300',
    text: 'text-emerald-800',
    badge: 'bg-emerald-500',
    badgeText: 'text-white',
    icon: TrendingUp,
    glow: 'shadow-emerald-100',
  },
  medium: {
    bg: 'bg-amber-50',
    border: 'border-amber-300',
    text: 'text-amber-800',
    badge: 'bg-amber-500',
    badgeText: 'text-white',
    icon: Minus,
    glow: 'shadow-amber-100',
  },
  weak: {
    bg: 'bg-red-50',
    border: 'border-red-300',
    text: 'text-red-800',
    badge: 'bg-red-500',
    badgeText: 'text-white',
    icon: TrendingDown,
    glow: 'shadow-red-100',
  },
} as const;

export const ResumeHeatmap: React.FC<ResumeHeatmapProps> = ({ resumeText }) => {
  const bullets = useMemo(() => scoreResumeBullets(resumeText), [resumeText]);

  if (!resumeText || bullets.length === 0) {
    return (
      <div className="text-center py-6 text-slate-400 text-sm">
        <Flame size={24} className="mx-auto mb-2 opacity-40" />
        No resume content to analyze.
      </div>
    );
  }

  const strongCount = bullets.filter((b) => b.label === 'strong').length;
  const mediumCount = bullets.filter((b) => b.label === 'medium').length;
  const weakCount = bullets.filter((b) => b.label === 'weak').length;

  return (
    <div className="space-y-4">
      {/* Summary Bar */}
      <div className="flex items-center gap-2 text-xs font-semibold">
        <div className="flex items-center gap-1.5 bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full">
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
          {strongCount} Strong
        </div>
        <div className="flex items-center gap-1.5 bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full">
          <div className="w-2 h-2 rounded-full bg-amber-500" />
          {mediumCount} Medium
        </div>
        <div className="flex items-center gap-1.5 bg-red-100 text-red-700 px-2.5 py-1 rounded-full">
          <div className="w-2 h-2 rounded-full bg-red-500" />
          {weakCount} Weak
        </div>
      </div>

      {/* Stacked Progress Bar */}
      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
        {strongCount > 0 && (
          <div
            className="bg-emerald-500 transition-all duration-500"
            style={{ width: `${(strongCount / bullets.length) * 100}%` }}
          />
        )}
        {mediumCount > 0 && (
          <div
            className="bg-amber-400 transition-all duration-500"
            style={{ width: `${(mediumCount / bullets.length) * 100}%` }}
          />
        )}
        {weakCount > 0 && (
          <div
            className="bg-red-400 transition-all duration-500"
            style={{ width: `${(weakCount / bullets.length) * 100}%` }}
          />
        )}
      </div>

      {/* Bullet List */}
      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
        {bullets.map((bullet: BulletScore, idx: number) => {
          const config = LABEL_CONFIG[bullet.label];
          const IconComponent = config.icon;
          return (
            <div
              key={idx}
              className={`flex items-start gap-2.5 p-3 rounded-lg border ${config.bg} ${config.border} ${config.glow} shadow-sm transition-all duration-200 hover:shadow-md`}
            >
              <div className={`shrink-0 mt-0.5 w-6 h-6 rounded-full ${config.badge} flex items-center justify-center`}>
                <IconComponent size={13} className={config.badgeText} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm leading-relaxed ${config.text}`}>
                  {bullet.text}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className={`text-[10px] uppercase font-bold tracking-wider ${config.badge} ${config.badgeText} px-2 py-0.5 rounded-full`}>
                    {bullet.label}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    Score: {bullet.score}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
