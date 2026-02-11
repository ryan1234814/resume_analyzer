export interface Experience {
  id: string;
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  description: string; // User's raw input
  refinedBullets?: string[]; // AI generated XYZ bullets
}

export interface Project {
  id: string;
  name: string;
  technologies: string;
  description: string;
  link?: string;
  refinedBullets?: string[];
}

export interface Education {
  id: string;
  institution: string;
  degree: string;
  year: string;
}

export interface CustomItem {
  id: string;
  title: string;
  subtitle?: string;
  date?: string;
  description: string;
}

export interface CustomSection {
  id: string;
  name: string; // The header title (e.g. "Volunteering")
  items: CustomItem[];
}

export interface UserProfile {
  fullName: string;
  email: string;
  phone: string;
  linkedin: string;
  website: string;
  summary: string;
  location: string;
  skills: string;
  experience: Experience[];
  projects: Project[];
  education: Education[];
  customSections: CustomSection[];
  // Defines the display order of sections (e.g., ['summary', 'experience', 'custom-1', 'education'])
  sectionOrder: string[]; 
  targetJobTitle?: string;
  targetCompany?: string;
  jobDescription?: string;
}

export interface AnalysisResult {
  atsScore: number;
  overallFeedback: string[];
  sectionScores: {
    impact: number;
    keywords: number;
    structure: number;
  };
  criticalIssues: string[];
  coverLetter: string;
  refinedSummary?: string;
  refinedSkills?: string;
}
