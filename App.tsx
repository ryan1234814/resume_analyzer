import React, { useState, useEffect, useRef, useCallback } from 'react';
import { DetailsPane } from './components/DetailsPane';
import { PreviewPane } from './components/PreviewPane';
import { AnalysisPane } from './components/AnalysisPane';
import { Login } from './components/Login';
import { UserProfile, AnalysisResult } from './types';
import { analyzeAndEnhanceResume } from './services/geminiService';

const initialProfile: UserProfile = {
  fullName: '',
  email: '',
  phone: '',
  linkedin: '',
  website: '',
  summary: '',
  location: '',
  skills: '',
  experience: [],
  projects: [],
  education: [],
  customSections: [],
  sectionOrder: ['summary', 'experience', 'projects', 'education', 'skills'],
  jobDescription: ''
};

// Helper to get a hash of only user-editable content (excludes AI generated fields)
// This prevents infinite loops where AI updates trigger a new analysis
const getContentHash = (p: UserProfile) => {
  return JSON.stringify({
    fullName: p.fullName,
    email: p.email,
    phone: p.phone,
    linkedin: p.linkedin,
    website: p.website,
    summary: p.summary,
    location: p.location,
    skills: p.skills,
    experience: p.experience.map(e => ({ ...e, refinedBullets: undefined })),
    projects: p.projects.map(p => ({ ...p, refinedBullets: undefined })),
    education: p.education,
    customSections: p.customSections,
    targetJobTitle: p.targetJobTitle,
    targetCompany: p.targetCompany,
    jobDescription: p.jobDescription
  });
};

export default function App() {
  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [mobileTab, setMobileTab] = useState<'details' | 'preview' | 'analysis'>('details');
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Ref to track the last content that was successfully analyzed
  const lastAnalyzedHash = useRef<string>(getContentHash(initialProfile));

  // Shared Analysis Logic
  const runAnalysis = useCallback(async (currentProfile: UserProfile) => {
    setIsGenerating(true);
    try {
      const result = await analyzeAndEnhanceResume(currentProfile);
      setAnalysis(result.analysis);
      
      // Merge refined bullets into the profile state
      setProfile(prev => ({
        ...prev,
        experience: prev.experience.map(exp => {
          const refined = result.refinedExperience.find(r => r.id === exp.id);
          return refined ? { ...exp, refinedBullets: refined.refinedBullets } : exp;
        }),
        projects: prev.projects.map(proj => {
          const refined = result.refinedProjects.find(r => r.id === proj.id);
          return refined ? { ...proj, refinedBullets: refined.refinedBullets } : proj;
        }),
      }));
      
      // Update hash to prevent re-triggering immediately
      lastAnalyzedHash.current = getContentHash(currentProfile);
    } catch (error) {
      console.error("Analysis failed:", error);
    } finally {
      setIsGenerating(false);
    }
  }, []);

  // Manual Trigger
  const handleManualGenerate = async () => {
    if (!profile.fullName && !profile.experience.length) {
      alert("Please enter at least your name and some experience before analyzing.");
      return;
    }
    await runAnalysis(profile);
    
    if (window.innerWidth < 1024) {
      setMobileTab('analysis');
    }
  };

  // Auto-Analysis Effect (Debounced)
  useEffect(() => {
    const currentHash = getContentHash(profile);
    
    // If content hasn't changed or is empty, skip
    if (currentHash === lastAnalyzedHash.current) return;
    if (!profile.fullName && profile.experience.length === 0) return;

    // Debounce timer (3 seconds)
    const timer = setTimeout(() => {
      runAnalysis(profile);
    }, 3000);

    return () => clearTimeout(timer);
  }, [profile, runAnalysis]);

  if (!isAuthenticated) {
      return <Login onLogin={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="flex h-screen w-full flex-col lg:flex-row overflow-hidden">
      {/* Mobile Tab Navigation */}
      <div className="lg:hidden flex border-b border-slate-200 bg-white">
        <button 
          className={`flex-1 p-3 text-sm font-medium ${mobileTab === 'details' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-500'}`}
          onClick={() => setMobileTab('details')}
        >
          Details
        </button>
        <button 
          className={`flex-1 p-3 text-sm font-medium ${mobileTab === 'preview' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-500'}`}
          onClick={() => setMobileTab('preview')}
        >
          Preview
        </button>
        <button 
          className={`flex-1 p-3 text-sm font-medium ${mobileTab === 'analysis' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-500'}`}
          onClick={() => setMobileTab('analysis')}
        >
          Report
        </button>
      </div>

      {/* Pane 1: Details (Left) */}
      <div className={`${mobileTab === 'details' ? 'block' : 'hidden'} lg:block lg:w-[30%] h-full relative z-10`}>
        <DetailsPane profile={profile} setProfile={setProfile} className="h-full" />
      </div>

      {/* Pane 2: Preview (Middle) - Largest */}
      <div className={`${mobileTab === 'preview' ? 'block' : 'hidden'} lg:block lg:w-[45%] h-full border-r border-slate-200 relative z-0`}>
        <PreviewPane 
          profile={profile} 
          setProfile={setProfile}
          analysis={analysis} 
          className="h-full" 
          isGenerating={isGenerating} 
          onGenerate={handleManualGenerate} 
        />
      </div>

      {/* Pane 3: Analysis (Right) */}
      <div className={`${mobileTab === 'analysis' ? 'block' : 'hidden'} lg:block lg:w-[25%] h-full`}>
        <AnalysisPane analysis={analysis} profile={profile} setProfile={setProfile} className="h-full" />
      </div>
    </div>
  );
}