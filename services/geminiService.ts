import { UserProfile, AnalysisResult, Experience, Project } from '../types';

// All API calls go through the backend which uses Groq API
// No client-side AI needed anymore

export async function parseResume(base64Data: string, mimeType: string): Promise<any> {
    try {
        const response = await fetch('/api/parse-resume', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ base64Data, mimeType })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Server error: ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        console.error("Resume Parsing Error:", error);
        throw error;
    }
}

export async function analyzeAndEnhanceResume(profile: UserProfile): Promise<{
  analysis: AnalysisResult;
  refinedExperience: Partial<Experience>[];
  refinedProjects: Partial<Project>[];
}> {
    try {
        const response = await fetch('/api/analyze-resume', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ profile })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Server error: ${response.status}`);
        }

        const data = await response.json();
        return {
            analysis: {
                atsScore: data.atsScore,
                sectionScores: data.sectionScores,
                overallFeedback: data.overallFeedback,
                criticalIssues: data.criticalIssues,
                coverLetter: data.coverLetter,
                refinedSummary: data.refinedSummary,
                refinedSkills: data.refinedSkills,
            },
            refinedExperience: data.refinedExperience,
            refinedProjects: data.refinedProjects,
        };
    } catch (error) {
        console.error("Resume Analysis Error:", error);
        throw error;
    }
}