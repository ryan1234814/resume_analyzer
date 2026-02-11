import React, { useState, useRef } from 'react';
import { UserProfile, AnalysisResult } from '../types';
import { FileText, Mail, Wand2, Download, Loader2, Upload, RefreshCw, Check, Activity } from 'lucide-react';
import { parseResume } from '../services/geminiService';

interface PreviewPaneProps {
  profile: UserProfile;
  setProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  analysis: AnalysisResult | null;
  className?: string;
  isGenerating: boolean;
  onGenerate: () => void;
}

export const PreviewPane: React.FC<PreviewPaneProps> = ({ profile, setProfile, analysis, className, isGenerating, onGenerate }) => {
  const [activeTab, setActiveTab] = useState<'resume' | 'coverLetter'>('resume');
  const [showEnhanced, setShowEnhanced] = useState(true);
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePrint = () => {
    window.print();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (window.confirm("This will overwrite your current profile data with extracted information. Continue?")) {
      setIsParsing(true);
      try {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = () => {
             const result = reader.result as string;
             const base64Data = result.split(',')[1];
             resolve(base64Data);
          };
          reader.onerror = error => reject(error);
        });

        const extractedData = await parseResume(base64, file.type);
        
        setProfile(prev => ({
          ...prev,
          fullName: extractedData.fullName || "",
          email: extractedData.email || "",
          phone: extractedData.phone || "",
          linkedin: extractedData.linkedin || "",
          website: extractedData.website || "",
          location: extractedData.location || "",
          summary: extractedData.summary || "",
          skills: extractedData.skills || "",
          experience: (extractedData.experience || []).map((exp: any) => ({
             ...exp,
             id: Math.random().toString(36).substr(2, 9)
          })),
          projects: (extractedData.projects || []).map((proj: any) => ({
             ...proj,
             id: Math.random().toString(36).substr(2, 9)
          })),
          education: (extractedData.education || []).map((edu: any) => ({
             ...edu,
             id: Math.random().toString(36).substr(2, 9)
          })),
          customSections: [],
          sectionOrder: ['summary', 'experience', 'projects', 'education', 'skills']
        }));
        
        alert("Resume parsed successfully!");
      } catch (error) {
        console.error(error);
        alert("Failed to parse resume. Please try again.");
      } finally {
        setIsParsing(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    }
  };

  const triggerFileUpload = () => {
    fileInputRef.current?.click();
  };

  const getExperienceContent = (exp: any) => {
    if (showEnhanced && exp.refinedBullets && exp.refinedBullets.length > 0) {
      return (
        <ul className="list-disc ml-4 mt-2 space-y-1">
          {exp.refinedBullets.map((bullet: string, idx: number) => (
            <li key={idx} className="text-slate-700 text-sm">{bullet}</li>
          ))}
        </ul>
      );
    }
    return <p className="mt-2 text-slate-700 text-sm whitespace-pre-wrap">{exp.description}</p>;
  };

  const getProjectContent = (proj: any) => {
     if (showEnhanced && proj.refinedBullets && proj.refinedBullets.length > 0) {
       return (
        <ul className="list-disc ml-4 mt-2 space-y-1">
          {proj.refinedBullets.map((bullet: string, idx: number) => (
            <li key={idx} className="text-slate-700 text-sm">{bullet}</li>
          ))}
        </ul>
       )
     }
     return <p className="mt-2 text-slate-700 text-sm whitespace-pre-wrap">{proj.description}</p>;
  }

  const ResumeView = () => (
    <div className="bg-white shadow-lg p-8 min-h-[11in] w-full max-w-[8.5in] mx-auto text-slate-800 relative transition-all duration-300" id="resume-document">
      {/* Header */}
      <div className="border-b-2 border-slate-800 pb-4 mb-6">
        <h1 className="text-3xl font-bold uppercase tracking-wide text-slate-900">{profile.fullName || 'Your Name'}</h1>
        <div className="mt-2 flex flex-wrap gap-3 text-sm text-slate-600">
          {profile.location && <span>{profile.location}</span>}
          {profile.phone && <span>| {profile.phone}</span>}
          {profile.email && <span>| {profile.email}</span>}
          {profile.linkedin && <span>| {profile.linkedin}</span>}
          {profile.website && <span>| {profile.website}</span>}
        </div>
      </div>

      {/* Dynamic Sections */}
      {profile.sectionOrder.map(sectionKey => {
          if (sectionKey === 'summary' && profile.summary) {
              return (
                <div key="summary" className="mb-6">
                    <h2 className="text-lg font-bold uppercase border-b border-slate-300 mb-2">Professional Summary</h2>
                    <p className="text-sm text-slate-700 leading-relaxed">{profile.summary}</p>
                </div>
              );
          }
          if (sectionKey === 'skills' && profile.skills) {
              return (
                <div key="skills" className="mb-6">
                    <h2 className="text-lg font-bold uppercase border-b border-slate-300 mb-2">Technical Skills</h2>
                    <p className="text-sm text-slate-700">{profile.skills}</p>
                </div>
              );
          }
          if (sectionKey === 'experience' && profile.experience.length > 0) {
              return (
                <div key="experience" className="mb-6">
                    <h2 className="text-lg font-bold uppercase border-b border-slate-300 mb-3">Experience</h2>
                    <div className="space-y-4">
                        {profile.experience.map((exp) => (
                        <div key={exp.id}>
                            <div className="flex justify-between items-baseline">
                            <h3 className="font-bold text-base text-slate-900">{exp.company}</h3>
                            <span className="text-sm text-slate-600 font-medium">{exp.startDate} - {exp.endDate}</span>
                            </div>
                            <div className="text-sm font-semibold text-slate-700 italic">{exp.role}</div>
                            {getExperienceContent(exp)}
                        </div>
                        ))}
                    </div>
                </div>
              );
          }
          if (sectionKey === 'projects' && profile.projects.length > 0) {
              return (
                <div key="projects" className="mb-6">
                    <h2 className="text-lg font-bold uppercase border-b border-slate-300 mb-3">Projects</h2>
                    <div className="space-y-4">
                        {profile.projects.map((proj) => (
                        <div key={proj.id}>
                            <div className="flex justify-between items-baseline">
                            <h3 className="font-bold text-base text-slate-900">{proj.name}</h3>
                            </div>
                            {proj.technologies && <div className="text-sm text-slate-600 mb-1">Stack: {proj.technologies}</div>}
                            {getProjectContent(proj)}
                        </div>
                        ))}
                    </div>
                </div>
              );
          }
          if (sectionKey === 'education' && profile.education.length > 0) {
              return (
                <div key="education" className="mb-6">
                    <h2 className="text-lg font-bold uppercase border-b border-slate-300 mb-3">Education</h2>
                    <div className="space-y-2">
                        {profile.education.map((edu) => (
                        <div key={edu.id}>
                            <div className="flex justify-between font-bold text-slate-900 text-sm">
                            <span>{edu.institution}</span>
                            <span>{edu.year}</span>
                            </div>
                            <div className="text-sm text-slate-700">{edu.degree}</div>
                        </div>
                        ))}
                    </div>
                </div>
              );
          }
          if (sectionKey.startsWith('custom-')) {
              const section = profile.customSections.find(s => s.id === sectionKey);
              if (section && section.items.length > 0) {
                  return (
                      <div key={section.id} className="mb-6">
                          <h2 className="text-lg font-bold uppercase border-b border-slate-300 mb-3">{section.name}</h2>
                          <div className="space-y-3">
                              {section.items.map((item) => (
                                  <div key={item.id}>
                                      <div className="flex justify-between items-baseline">
                                          <h3 className="font-bold text-base text-slate-900">{item.title}</h3>
                                          <span className="text-sm text-slate-600 font-medium">{item.date}</span>
                                      </div>
                                      {item.subtitle && <div className="text-sm font-semibold text-slate-700 italic">{item.subtitle}</div>}
                                      {item.description && <p className="mt-1 text-slate-700 text-sm whitespace-pre-wrap">{item.description}</p>}
                                  </div>
                              ))}
                          </div>
                      </div>
                  );
              }
          }
          return null;
      })}
    </div>
  );

  const CoverLetterView = () => (
    <div className="bg-white shadow-lg p-12 min-h-[11in] w-full max-w-[8.5in] mx-auto text-slate-800 whitespace-pre-wrap leading-relaxed font-serif relative transition-all duration-300" id="cover-letter-document">
      {analysis?.coverLetter ? (
        analysis.coverLetter
      ) : (
        <div className="flex flex-col items-center justify-center h-full text-slate-400">
          <Mail size={48} className="mb-4 opacity-50" />
          <p>Analyzing profile to generate tailored cover letter...</p>
        </div>
      )}
    </div>
  );

  return (
    <div className={`flex flex-col h-full bg-slate-100 relative ${className}`}>
      {/* Toolbar */}
      <div className="p-4 bg-white border-b border-slate-200 flex justify-between items-center shadow-sm sticky top-0 z-20 no-print flex-wrap gap-2">
        <div className="flex items-center gap-3">
            <div className="flex bg-slate-100 rounded-lg p-1">
            <button
                onClick={() => setActiveTab('resume')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2 ${activeTab === 'resume' ? 'bg-white shadow text-blue-600' : 'text-slate-600 hover:text-slate-900'}`}
            >
                <FileText size={16} /> Resume
            </button>
            <button
                onClick={() => setActiveTab('coverLetter')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2 ${activeTab === 'coverLetter' ? 'bg-white shadow text-blue-600' : 'text-slate-600 hover:text-slate-900'}`}
            >
                <Mail size={16} /> Cover Letter
            </button>
            </div>
            
            {/* Status Indicator */}
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs font-medium text-slate-500">
                {isGenerating ? (
                    <>
                        <RefreshCw size={12} className="animate-spin text-blue-500" />
                        <span className="text-blue-600">Analyzing...</span>
                    </>
                ) : analysis ? (
                    <>
                        <Check size={12} className="text-green-500" />
                        <span>Up to date</span>
                    </>
                ) : (
                    <>
                        <Activity size={12} />
                        <span>Ready</span>
                    </>
                )}
            </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Upload Button */}
          <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept=".pdf,application/pdf,image/*,.txt" 
              onChange={handleFileUpload}
          />
          <button 
            onClick={triggerFileUpload}
            disabled={isParsing}
            className="flex items-center gap-2 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors text-sm font-medium disabled:opacity-50"
            title="Upload PDF or Image Resume"
          >
             {isParsing ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
             <span className="hidden sm:inline">Import</span>
          </button>

          {activeTab === 'resume' && analysis && (
            <label className="flex items-center cursor-pointer select-none">
              <div className="relative">
                <input type="checkbox" className="sr-only" checked={showEnhanced} onChange={() => setShowEnhanced(!showEnhanced)} />
                <div className={`block w-10 h-6 rounded-full transition-colors ${showEnhanced ? 'bg-green-500' : 'bg-slate-300'}`}></div>
                <div className={`dot absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${showEnhanced ? 'transform translate-x-4' : ''}`}></div>
              </div>
              <span className="ml-2 text-sm font-medium text-slate-700 hidden xl:inline">AI Enhanced</span>
            </label>
          )}

          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors text-sm font-medium"
            title="Download as PDF"
          >
            <Download size={16} />
            <span className="hidden sm:inline">PDF</span>
          </button>
          
          <button
            onClick={onGenerate}
            disabled={isGenerating}
            className={`flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-md shadow-sm transition-all font-medium text-sm`}
            title="Force re-analysis"
          >
            <Wand2 size={16} className={isGenerating ? "animate-spin text-blue-600" : "text-blue-600"} />
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-8 bg-slate-100 scroll-smooth">
        {activeTab === 'resume' ? <ResumeView /> : <CoverLetterView />}
      </div>
    </div>
  );
};