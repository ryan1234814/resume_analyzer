import { GoogleGenAI, Type } from "@google/genai";
import { UserProfile, AnalysisResult, Experience, Project } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// We define the schema for the expected JSON response from Gemini
const analysisSchema = {
  type: Type.OBJECT,
  properties: {
    refinedExperience: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          refinedBullets: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING },
            description: "Bullet points rewritten in the XYZ format (Accomplished [X] as measured by [Y], by doing [Z])."
          }
        },
        propertyOrdering: ["id", "refinedBullets"]
      },
    },
    refinedProjects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          refinedBullets: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING },
            description: "Bullet points rewritten in the XYZ format."
          }
        },
        propertyOrdering: ["id", "refinedBullets"]
      },
    },
    coverLetter: {
      type: Type.STRING,
      description: "A professional cover letter tailored to the job description and company."
    },
    atsScore: {
      type: Type.INTEGER,
      description: "A score from 0 to 100 indicating ATS compatibility."
    },
    sectionScores: {
      type: Type.OBJECT,
      properties: {
        impact: { type: Type.INTEGER, description: "0-100 score on quantifiable impact." },
        keywords: { type: Type.INTEGER, description: "0-100 score on keyword matching." },
        structure: { type: Type.INTEGER, description: "0-100 score on resume structure." }
      },
      propertyOrdering: ["impact", "keywords", "structure"]
    },
    overallFeedback: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "General feedback on the resume."
    },
    criticalIssues: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Critical missing elements or formatting errors."
    }
  },
  required: ["refinedExperience", "refinedProjects", "coverLetter", "atsScore", "sectionScores", "overallFeedback", "criticalIssues"],
  propertyOrdering: ["refinedExperience", "refinedProjects", "coverLetter", "atsScore", "sectionScores", "overallFeedback", "criticalIssues"]
};

const resumeParsingSchema = {
  type: Type.OBJECT,
  properties: {
    fullName: { type: Type.STRING },
    email: { type: Type.STRING },
    phone: { type: Type.STRING },
    linkedin: { type: Type.STRING },
    website: { type: Type.STRING },
    location: { type: Type.STRING },
    summary: { type: Type.STRING },
    skills: { type: Type.STRING, description: "Comma separated list of skills" },
    experience: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          company: { type: Type.STRING },
          role: { type: Type.STRING },
          startDate: { type: Type.STRING },
          endDate: { type: Type.STRING },
          description: { type: Type.STRING }
        }
      }
    },
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          technologies: { type: Type.STRING },
          description: { type: Type.STRING }
        }
      }
    },
    education: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          institution: { type: Type.STRING },
          degree: { type: Type.STRING },
          year: { type: Type.STRING }
        }
      }
    }
  },
  required: ["fullName", "experience", "education", "skills"],
};

export async function parseResume(base64Data: string, mimeType: string): Promise<any> {
  try {
    const prompt = `
      Extract the following information from this resume document into a structured JSON format.
      If a field is missing, leave it as an empty string or empty array.
      For the 'description' fields in experience and projects, keep the original text as much as possible, including bullet points.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Data
            }
          },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: resumeParsingSchema,
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");

    return JSON.parse(text);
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
    // We strip out internal properties that might confuse the model, but keep IDs
    const cleanProfile = {
      ...profile,
      experience: profile.experience.map(({ refinedBullets, ...rest }) => rest),
      projects: profile.projects.map(({ refinedBullets, ...rest }) => rest),
      // Ensure custom sections are passed
      customSections: profile.customSections,
    };

    const prompt = `
      You are a strict ATS (Applicant Tracking System) Algorithm and Expert Resume Writer.
      
      I will provide you with a candidate's profile and optionally a target job description.
      
      Your tasks are:
      1. REWRITE the "description" fields for Experience and Projects into the "XYZ Formula" (Accomplished [X] as measured by [Y], by doing [Z]). Make them punchy, quantifiable, and action-oriented. Return these as "refinedBullets".
      2. GENERATE a tailored Cover Letter based on the profile and the provided Job Description (if any).
      3. ANALYZE the resume for ATS compatibility. 
         - Be strict. Do not give 100 easily. 
         - Check for missing keywords if a Job Description is provided.
         - Check for lack of quantifiable metrics.
         - Check for formatting issues (hypothetically, like lack of contact info).
         - Consider custom sections (e.g. Volunteering) in your analysis but do not rewrite them.
      
      CRITICAL: You MUST return the "refinedExperience" and "refinedProjects" arrays with the EXACT matching "id" from the input so I can map them back to the UI. Do not generate new IDs.
      
      Candidate Profile:
      ${JSON.stringify(cleanProfile, null, 2)}
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: analysisSchema,
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");

    const data = JSON.parse(text);

    return {
      analysis: {
        atsScore: data.atsScore,
        sectionScores: data.sectionScores,
        overallFeedback: data.overallFeedback,
        criticalIssues: data.criticalIssues,
        coverLetter: data.coverLetter,
      },
      refinedExperience: data.refinedExperience,
      refinedProjects: data.refinedProjects,
    };
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
}