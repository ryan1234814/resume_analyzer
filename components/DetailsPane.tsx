import React, { useState, useRef } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp, Sparkles, GripVertical, Upload, Loader2 } from 'lucide-react';
import { UserProfile, Experience, Education, Project, CustomSection, CustomItem } from '../types';
import { parseResume } from '../services/geminiService';

interface DetailsPaneProps {
  profile: UserProfile;
  setProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  className?: string;
}

const sampleProfile: UserProfile = {
  fullName: "Alex Chen",
  email: "alex.chen@example.com",
  phone: "(555) 123-4567",
  linkedin: "linkedin.com/in/alexchen-dev",
  website: "alexchen.dev",
  location: "San Francisco, CA",
  summary: "Results-driven Software Engineer with 5+ years of experience in full-stack development, specialized in React, Node.js, and cloud architecture. Proven track record of improving application performance and leading cross-functional teams.",
  skills: "JavaScript, TypeScript, React, Node.js, AWS, Docker, GraphQL, PostgreSQL, CI/CD, Agile Methodologies",
  experience: [
    {
      id: "1",
      company: "TechFlow Solutions",
      role: "Senior Frontend Engineer",
      startDate: "2021-03",
      endDate: "Present",
      description: "Led the migration of a legacy jQuery app to React. Improved page load times by 40%. Mentored 3 junior developers. Implemented a new design system used across 4 products."
    },
    {
      id: "2",
      company: "Innovate Corp",
      role: "Software Developer",
      startDate: "2018-06",
      endDate: "2021-02",
      description: "Developed and maintained multiple client-facing web applications. Collaborated with UX designers to implement responsive designs. Reduced server costs by optimizing database queries."
    }
  ],
  projects: [
    {
      id: "3",
      name: "E-commerce Dashboard",
      technologies: "React, Redux, Firebase",
      description: "Built a real-time analytics dashboard for e-commerce store owners. Visualized sales data using D3.js. Handled over 10k daily active users."
    }
  ],
  education: [
    {
      id: "4",
      institution: "University of California, Berkeley",
      degree: "B.S. Computer Science",
      year: "2018"
    }
  ],
  customSections: [
    {
        id: "custom-5",
        name: "Volunteering",
        items: [{ id: "c1", title: "Code for Good", subtitle: "Mentor", date: "2020", description: "Mentored high school students in web development." }]
    }
  ],
  sectionOrder: ['summary', 'experience', 'projects', 'education', 'skills', 'custom-5'],
  jobDescription: "We are looking for a Senior Full Stack Engineer with strong React and Node.js skills to join our platform team. You will build scalable features and mentor junior devs.",
  targetJobTitle: "Senior Full Stack Engineer",
  targetCompany: "Google"
};

export const DetailsPane: React.FC<DetailsPaneProps> = ({ profile, setProfile, className }) => {
  const [activeSection, setActiveSection] = useState<string | null>("personal");
  const [newSectionName, setNewSectionName] = useState("");
  const [isAddingSection, setIsAddingSection] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleSection = (section: string) => {
    setActiveSection(activeSection === section ? null : section);
  };

  const fillSampleData = () => {
    if (window.confirm("This will overwrite your current data with sample data. Continue?")) {
      setProfile(sampleProfile);
    }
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
             // Remove the data URL prefix (e.g., "data:application/pdf;base64,")
             const base64Data = result.split(',')[1];
             resolve(base64Data);
          };
          reader.onerror = error => reject(error);
        });

        const extractedData = await parseResume(base64, file.type);
        
        // Map extracted data to profile structure with IDs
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
          // Keep custom sections and order from previous state if needed, or reset?
          // For now let's keep the standard structure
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

  const handleInputChange = (field: keyof UserProfile, value: string) => {
    setProfile(prev => ({ ...prev, [field]: value }));
  };

  // --- Array Item Handlers (Experience, Projects, Education) ---
  const handleArrayChange = <T extends { id: string }>(
    field: 'experience' | 'projects' | 'education',
    id: string,
    key: keyof T,
    value: string
  ) => {
    setProfile(prev => ({
      ...prev,
      [field]: prev[field].map((item: any) => (item.id === id ? { ...item, [key]: value } : item)),
    }));
  };

  const addItem = (field: 'experience' | 'projects' | 'education') => {
    const newId = Math.random().toString(36).substr(2, 9);
    const emptyItem: any = field === 'experience' 
      ? { id: newId, company: '', role: '', startDate: '', endDate: '', description: '' }
      : field === 'projects'
      ? { id: newId, name: '', technologies: '', description: '' }
      : { id: newId, institution: '', degree: '', year: '' };

    setProfile(prev => ({ ...prev, [field]: [...prev[field], emptyItem] }));
  };

  const removeItem = (field: 'experience' | 'projects' | 'education', id: string) => {
    setProfile(prev => ({
      ...prev,
      [field]: prev[field].filter((item: any) => item.id !== id),
    }));
  };

  // --- Custom Section Handlers ---

  const addCustomSection = () => {
      if (!newSectionName.trim()) return;
      const newId = `custom-${Math.random().toString(36).substr(2, 6)}`;
      const newSection: CustomSection = {
          id: newId,
          name: newSectionName,
          items: []
      };
      
      setProfile(prev => ({
          ...prev,
          customSections: [...prev.customSections, newSection],
          sectionOrder: [...prev.sectionOrder, newId]
      }));
      setNewSectionName("");
      setIsAddingSection(false);
      setActiveSection(newId);
  };

  const removeCustomSection = (id: string) => {
      if(!window.confirm("Are you sure? This will delete the entire section.")) return;
      setProfile(prev => ({
          ...prev,
          customSections: prev.customSections.filter(s => s.id !== id),
          sectionOrder: prev.sectionOrder.filter(sid => sid !== id)
      }));
  };

  const addCustomItem = (sectionId: string) => {
      setProfile(prev => ({
          ...prev,
          customSections: prev.customSections.map(s => {
              if (s.id !== sectionId) return s;
              return {
                  ...s,
                  items: [...s.items, { id: Math.random().toString(36).substr(2, 9), title: '', subtitle: '', date: '', description: '' }]
              };
          })
      }));
  };

  const updateCustomItem = (sectionId: string, itemId: string, key: keyof CustomItem, value: string) => {
      setProfile(prev => ({
          ...prev,
          customSections: prev.customSections.map(s => {
              if (s.id !== sectionId) return s;
              return {
                  ...s,
                  items: s.items.map(i => i.id === itemId ? { ...i, [key]: value } : i)
              };
          })
      }));
  };
  
  const removeCustomItem = (sectionId: string, itemId: string) => {
      setProfile(prev => ({
          ...prev,
          customSections: prev.customSections.map(s => {
              if (s.id !== sectionId) return s;
              return { ...s, items: s.items.filter(i => i.id !== itemId) };
          })
      }));
  };

  // --- Drag & Drop Handlers ---

  const handleDragStart = (e: React.DragEvent, index: number) => {
    // Only allow drag if the handle is the target
    const target = e.target as HTMLElement;
    if (!target.closest('.drag-handle')) {
      e.preventDefault();
      return;
    }
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault(); // Allow drop
    if (draggedIndex === null || draggedIndex === index) return;

    // Swap sections in the order array
    const newOrder = [...profile.sectionOrder];
    const draggedItem = newOrder[draggedIndex];
    newOrder.splice(draggedIndex, 1);
    newOrder.splice(index, 0, draggedItem);

    setProfile(prev => ({ ...prev, sectionOrder: newOrder }));
    setDraggedIndex(index);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  // --- Render Helpers ---

  const renderSectionHeader = (title: string, id: string, index: number, isCustom = false) => (
      <div className="flex items-center justify-between group py-1">
          <div className="flex items-center gap-3 flex-1 overflow-hidden">
             {/* Drag Handle */}
             <div 
               className="drag-handle p-1 cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 rounded hover:bg-slate-100 transition-colors"
               title="Drag to reorder"
             >
                <GripVertical size={18} />
             </div>
             
             {/* Toggle & Title */}
             <div 
                className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer flex-1 select-none truncate"
                onClick={() => toggleSection(id)}
             >
                 {id === activeSection ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                 <span>{title}</span>
             </div>
          </div>
          
          <div className="flex items-center gap-1">
              {isCustom && (
                  <button onClick={() => removeCustomSection(id)} className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded transition-colors" title="Delete Section">
                      <Trash2 size={16} />
                  </button>
              )}
          </div>
      </div>
  );

  return (
    <div className={`flex flex-col h-full bg-white border-r border-slate-200 overflow-y-auto ${className}`}>
      <div className="p-6 border-b border-slate-100 bg-slate-50 sticky top-0 z-10 flex flex-col gap-4">
        <div className="flex justify-between items-start">
            <div>
            <h2 className="text-xl font-bold text-slate-800">Details Pane</h2>
            <p className="text-sm text-slate-500">Enter your information below</p>
            </div>
            <div className="flex gap-2">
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
                className="text-xs flex items-center gap-1 bg-blue-600 text-white px-3 py-1.5 rounded hover:bg-blue-700 transition-colors disabled:opacity-50"
                title="Upload PDF or Image Resume"
                >
                    {isParsing ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />} 
                    {isParsing ? "Parsing..." : "Upload Resume"}
                </button>
                <button 
                onClick={fillSampleData}
                className="text-xs flex items-center gap-1 bg-indigo-50 text-indigo-600 px-3 py-1.5 rounded hover:bg-indigo-100 transition-colors"
                title="Fill with sample data"
                >
                <Sparkles size={12} /> Auto-Fill
                </button>
            </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Fixed Sections: Target & Personal */}
        <div className="space-y-4 border border-blue-100 bg-blue-50 p-4 rounded-lg">
          <h3 className="font-semibold text-blue-900 flex items-center justify-between cursor-pointer" onClick={() => toggleSection("target")}>
            Target Role (Internal)
            {activeSection === "target" ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </h3>
          {activeSection === "target" && (
            <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
              <input
                type="text"
                placeholder="Target Job Title"
                className="w-full p-2 border border-blue-200 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                value={profile.targetJobTitle || ''}
                onChange={(e) => handleInputChange('targetJobTitle', e.target.value)}
              />
              <input
                type="text"
                placeholder="Target Company Name"
                className="w-full p-2 border border-blue-200 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                value={profile.targetCompany || ''}
                onChange={(e) => handleInputChange('targetCompany', e.target.value)}
              />
              <textarea
                placeholder="Paste the Job Description here..."
                className="w-full p-2 border border-blue-200 rounded h-24 focus:ring-2 focus:ring-blue-500 outline-none text-sm resize-none"
                value={profile.jobDescription || ''}
                onChange={(e) => handleInputChange('jobDescription', e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="space-y-4">
          <h3 className="font-semibold text-slate-700 flex items-center justify-between cursor-pointer" onClick={() => toggleSection("personal")}>
            Personal Info
            {activeSection === "personal" ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </h3>
          {activeSection === "personal" && (
            <div className="grid grid-cols-1 gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
              <input type="text" placeholder="Full Name" className="input-field" value={profile.fullName} onChange={e => handleInputChange('fullName', e.target.value)} />
              <input type="email" placeholder="Email" className="input-field" value={profile.email} onChange={e => handleInputChange('email', e.target.value)} />
              <input type="text" placeholder="Phone" className="input-field" value={profile.phone} onChange={e => handleInputChange('phone', e.target.value)} />
              <input type="text" placeholder="LinkedIn URL" className="input-field" value={profile.linkedin} onChange={e => handleInputChange('linkedin', e.target.value)} />
              <input type="text" placeholder="Location" className="input-field" value={profile.location} onChange={e => handleInputChange('location', e.target.value)} />
              <input type="text" placeholder="Portfolio / Website" className="input-field" value={profile.website} onChange={e => handleInputChange('website', e.target.value)} />
            </div>
          )}
        </div>
        
        <hr className="border-slate-200 my-4" />

        {/* Dynamic Sections based on Order */}
        <div className="space-y-1">
        {profile.sectionOrder.map((sectionKey, index) => {
            const dragProps = {
                draggable: true,
                onDragStart: (e: React.DragEvent) => handleDragStart(e, index),
                onDragOver: (e: React.DragEvent) => handleDragOver(e, index),
                onDragEnd: handleDragEnd,
                className: `space-y-2 transition-all duration-200 rounded-lg p-2 ${draggedIndex === index ? 'bg-slate-50 ring-2 ring-blue-300 shadow-sm opacity-60' : 'hover:bg-slate-50/50'}`
            };

            // Summary
            if (sectionKey === 'summary') {
                return (
                    <div key="summary" {...dragProps}>
                       {renderSectionHeader("Professional Summary", "summary", index)}
                       {activeSection === "summary" && (
                           <textarea placeholder="Summary..." className="input-field h-24 resize-none animate-in fade-in slide-in-from-top-2" value={profile.summary} onChange={e => handleInputChange('summary', e.target.value)} />
                       )}
                    </div>
                );
            }
            // Skills
            if (sectionKey === 'skills') {
                 return (
                    <div key="skills" {...dragProps}>
                       {renderSectionHeader("Skills", "skills", index)}
                       {activeSection === "skills" && (
                          <textarea 
                            placeholder="List your skills..." 
                            className="input-field h-24 resize-none animate-in fade-in slide-in-from-top-2"
                            value={profile.skills}
                            onChange={e => handleInputChange('skills', e.target.value)}
                          />
                       )}
                    </div>
                 );
            }
            // Experience
            if (sectionKey === 'experience') {
                return (
                    <div key="experience" {...dragProps}>
                        {renderSectionHeader("Experience", "experience", index)}
                        {activeSection === "experience" && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-top-2 pt-2">
                            {profile.experience.map((exp) => (
                                <div key={exp.id} className="p-4 bg-white border border-slate-200 rounded-lg space-y-3 relative group">
                                <button onClick={() => removeItem('experience', exp.id)} className="absolute top-2 right-2 text-slate-400 hover:text-red-500"><Trash2 size={16} /></button>
                                <div className="grid grid-cols-2 gap-2">
                                    <input type="text" placeholder="Company" className="input-field" value={exp.company} onChange={e => handleArrayChange<Experience>('experience', exp.id, 'company', e.target.value)} />
                                    <input type="text" placeholder="Role" className="input-field" value={exp.role} onChange={e => handleArrayChange<Experience>('experience', exp.id, 'role', e.target.value)} />
                                    <input type="text" placeholder="Start" className="input-field" value={exp.startDate} onChange={e => handleArrayChange<Experience>('experience', exp.id, 'startDate', e.target.value)} />
                                    <input type="text" placeholder="End" className="input-field" value={exp.endDate} onChange={e => handleArrayChange<Experience>('experience', exp.id, 'endDate', e.target.value)} />
                                </div>
                                <textarea placeholder="Description..." className="input-field h-24 resize-none" value={exp.description} onChange={e => handleArrayChange<Experience>('experience', exp.id, 'description', e.target.value)} />
                                </div>
                            ))}
                            <button onClick={() => addItem('experience')} className="flex items-center gap-2 text-sm text-blue-600 font-medium hover:text-blue-700"><Plus size={16} /> Add Experience</button>
                            </div>
                        )}
                    </div>
                );
            }
            // Projects
            if (sectionKey === 'projects') {
                return (
                    <div key="projects" {...dragProps}>
                        {renderSectionHeader("Projects", "projects", index)}
                         {activeSection === "projects" && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-top-2 pt-2">
                              {profile.projects.map((proj) => (
                                <div key={proj.id} className="p-4 bg-white border border-slate-200 rounded-lg space-y-3 relative">
                                  <button onClick={() => removeItem('projects', proj.id)} className="absolute top-2 right-2 text-slate-400 hover:text-red-500"><Trash2 size={16} /></button>
                                  <input type="text" placeholder="Project Name" className="input-field w-full" value={proj.name} onChange={e => handleArrayChange<Project>('projects', proj.id, 'name', e.target.value)} />
                                  <input type="text" placeholder="Technologies" className="input-field w-full" value={proj.technologies} onChange={e => handleArrayChange<Project>('projects', proj.id, 'technologies', e.target.value)} />
                                  <textarea placeholder="Description" className="input-field h-20 w-full resize-none" value={proj.description} onChange={e => handleArrayChange<Project>('projects', proj.id, 'description', e.target.value)} />
                                </div>
                              ))}
                              <button onClick={() => addItem('projects')} className="flex items-center gap-2 text-sm text-blue-600 font-medium hover:text-blue-700"><Plus size={16} /> Add Project</button>
                            </div>
                         )}
                    </div>
                );
            }
            // Education
            if (sectionKey === 'education') {
                return (
                    <div key="education" {...dragProps}>
                         {renderSectionHeader("Education", "education", index)}
                         {activeSection === "education" && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-top-2 pt-2">
                              {profile.education.map((edu) => (
                                <div key={edu.id} className="p-4 bg-white border border-slate-200 rounded-lg space-y-3 relative">
                                   <button onClick={() => removeItem('education', edu.id)} className="absolute top-2 right-2 text-slate-400 hover:text-red-500"><Trash2 size={16} /></button>
                                   <input type="text" placeholder="Institution" className="input-field w-full" value={edu.institution} onChange={e => handleArrayChange<Education>('education', edu.id, 'institution', e.target.value)} />
                                   <div className="grid grid-cols-2 gap-2">
                                     <input type="text" placeholder="Degree" className="input-field" value={edu.degree} onChange={e => handleArrayChange<Education>('education', edu.id, 'degree', e.target.value)} />
                                     <input type="text" placeholder="Year" className="input-field" value={edu.year} onChange={e => handleArrayChange<Education>('education', edu.id, 'year', e.target.value)} />
                                   </div>
                                </div>
                              ))}
                              <button onClick={() => addItem('education')} className="flex items-center gap-2 text-sm text-blue-600 font-medium hover:text-blue-700"><Plus size={16} /> Add Education</button>
                            </div>
                         )}
                    </div>
                );
            }
            
            // Custom Sections
            if (sectionKey.startsWith('custom-')) {
                const section = profile.customSections.find(s => s.id === sectionKey);
                if (!section) return null;
                return (
                    <div key={section.id} {...dragProps}>
                        {renderSectionHeader(section.name, section.id, index, true)}
                        {activeSection === section.id && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-top-2 pt-2">
                                {section.items.map((item) => (
                                    <div key={item.id} className="p-4 bg-white border border-slate-200 rounded-lg space-y-3 relative">
                                        <button onClick={() => removeCustomItem(section.id, item.id)} className="absolute top-2 right-2 text-slate-400 hover:text-red-500"><Trash2 size={16} /></button>
                                        <div className="grid grid-cols-2 gap-2">
                                            <input type="text" placeholder="Title (e.g. Award Name)" className="input-field" value={item.title} onChange={e => updateCustomItem(section.id, item.id, 'title', e.target.value)} />
                                            <input type="text" placeholder="Subtitle (e.g. Issuer)" className="input-field" value={item.subtitle || ''} onChange={e => updateCustomItem(section.id, item.id, 'subtitle', e.target.value)} />
                                        </div>
                                        <input type="text" placeholder="Date / Year" className="input-field w-full" value={item.date || ''} onChange={e => updateCustomItem(section.id, item.id, 'date', e.target.value)} />
                                        <textarea placeholder="Description" className="input-field h-20 w-full resize-none" value={item.description} onChange={e => updateCustomItem(section.id, item.id, 'description', e.target.value)} />
                                    </div>
                                ))}
                                <button onClick={() => addCustomItem(section.id)} className="flex items-center gap-2 text-sm text-blue-600 font-medium hover:text-blue-700">
                                    <Plus size={16} /> Add Item
                                </button>
                            </div>
                        )}
                    </div>
                );
            }
            return null;
        })}
        </div>
        
        {/* Add New Section UI */}
        <div className="pt-4 border-t border-slate-200">
             {!isAddingSection ? (
                 <button onClick={() => setIsAddingSection(true)} className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors">
                     <Plus size={18} /> Add Custom Section
                 </button>
             ) : (
                 <div className="flex gap-2 items-center animate-in fade-in slide-in-from-bottom-2">
                     <input 
                         type="text" 
                         placeholder="Section Name (e.g. Volunteering)" 
                         className="input-field flex-1"
                         value={newSectionName}
                         onChange={e => setNewSectionName(e.target.value)}
                         onKeyDown={e => e.key === 'Enter' && addCustomSection()}
                         autoFocus
                     />
                     <button onClick={addCustomSection} className="bg-blue-600 text-white px-3 py-1.5 rounded text-sm font-medium hover:bg-blue-700">Add</button>
                     <button onClick={() => setIsAddingSection(false)} className="text-slate-500 hover:text-slate-800 px-2">Cancel</button>
                 </div>
             )}
        </div>
      </div>
      
      <style>{`
        .input-field {
          width: 100%;
          padding: 0.5rem 0.75rem;
          border: 1px solid #e2e8f0;
          border-radius: 0.375rem;
          font-size: 0.875rem;
          line-height: 1.25rem;
          outline: none;
          transition: all 0.2s;
        }
        .input-field:focus {
          border-color: #3b82f6;
          box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.1);
        }
      `}</style>
    </div>
  );
};