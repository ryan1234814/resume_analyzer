import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenAI, SchemaType } from '@google/genai';
import path from 'path';
import fs from 'fs';

// Load env from root
dotenv.config({ path: path.join(__dirname, '../../.env') });

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

const PORT = 3001;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY is missing in backend .env");
    process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

// --- Simple Local Vector Store Implementation ---
const DB_FILE = path.join(__dirname, '../vector_db.json');

interface Document {
    id: string;
    vector: number[];
    text: string;
    metadata: any;
}

interface SearchResult extends Document {
    score: number;
}

class SimpleVectorStore {
    private documents: Document[];

    constructor() {
        this.documents = [];
        this.load();
    }

    load() {
        if (fs.existsSync(DB_FILE)) {
            try {
                this.documents = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
                console.log(`Loaded ${this.documents.length} documents from vector store.`);
            } catch (e) {
                console.error("Error loading vector DB:", e);
                this.documents = [];
            }
        }
    }

    save() {
        fs.writeFileSync(DB_FILE, JSON.stringify(this.documents, null, 2));
    }

    async addDocument(text: string, metadata: any): Promise<Document> {
        const embedding = await getEmbedding(text);
        const doc: Document = {
            id: Math.random().toString(36).substring(7),
            vector: embedding,
            text,
            metadata
        };
        this.documents.push(doc);
        this.save();
        return doc;
    }

    // Cosine similarity search
    async search(queryText: string, topK: number = 3): Promise<SearchResult[]> {
        const queryVector = await getEmbedding(queryText);
        
        const results = this.documents.map(doc => {
            const similarity = this.cosineSimilarity(queryVector, doc.vector);
            return { ...doc, score: similarity };
        });

        results.sort((a, b) => b.score - a.score);
        return results.slice(0, topK);
    }

    cosineSimilarity(vecA: number[], vecB: number[]): number {
        let dotProduct = 0;
        let normA = 0;
        let normB = 0;
        for (let i = 0; i < vecA.length; i++) {
            dotProduct += vecA[i] * vecB[i];
            normA += vecA[i] * vecA[i];
            normB += vecB[i] * vecB[i];
        }
        return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
    }
}

// Helper to get embeddings
async function getEmbedding(text: string): Promise<number[]> {
    try {
        const response = await ai.models.embedContent({
             model: "text-embedding-004",
             content: {
                 parts: [{ text }]
             }
        });
        if (!response.embedding?.values) {
             throw new Error("No embedding returned");
        }
        return response.embedding.values;
    } catch (e) {
        console.error("Error generating embedding:", e);
        throw e;
    }
}

const vectorStore = new SimpleVectorStore();

// --- Routes ---

app.get('/', (req: Request, res: Response) => {
    res.send({ status: 'ok', message: 'ResumeAI Backend is running' });
});

// Endpoint to parse resume (Proxying Gemini)
app.post('/api/parse-resume', async (req: Request, res: Response) => {
    try {
        const { base64Data, mimeType } = req.body;
        
        console.log(`Parsing resume with model gemini-1.5-flash. Mime: ${mimeType}, Data Length: ${base64Data ? base64Data.length : 0}`);
        
        const strictPrompt = `
          You are a professional resume parser. 
          Extract the following information from the provided resume file and return valid JSON ONLY.
          Do not include markdown formatting like \`\`\`json.
          
          Structure your JSON EXACTLY as follows:
          {
              "fullName": "string",
              "email": "string",
              "phone": "string",
              "linkedin": "string (url)",
              "website": "string (url)",
              "location": "string",
              "summary": "string",
              "skills": "string (comma separated)",
              "experience": [
                  { "company": "string", "role": "string", "startDate": "string", "endDate": "string", "description": "string" }
              ],
              "projects": [
                  { "name": "string", "technologies": "string", "description": "string" }
              ],
              "education": [
                  { "institution": "string", "degree": "string", "year": "string" }
              ]
          }
          
          If a field is not found, use empty strings or empty arrays. 
          For descriptions, preserve the original text including bullet points if possible.
        `;

        try {
            const response = await ai.models.generateContent({
                model: "gemini-1.5-flash",
                contents: {
                parts: [
                    {
                    inlineData: {
                        mimeType: mimeType,
                        data: base64Data
                    }
                    },
                    { text: strictPrompt }
                ]
                },
                config: {
                    responseMimeType: "application/json"
                },
            });

            console.log("Gemini response received.");
            const text = response.text();
            if (!text) throw new Error("No response text from AI");

            let cleanedText = text.replace(/```json/g, '').replace(/```/g, '').trim();
            console.log("Cleaned Text:", cleanedText.substring(0, 100) + "...");
            
            res.json(JSON.parse(cleanedText));
        } catch (innerError) {
            console.error("Gemini GenerateContent Error:", innerError);
            throw innerError;
        }

    } catch (error: any) {
        console.error("Parse error DETAIL:", error);
        res.status(500).json({ error: error.message, details: error.toString() });
    }
});

// Endpoint to analyze resume (Proxying Gemini + Vector Search)
app.post('/api/analyze-resume', async (req: Request, res: Response) => {
    try {
        const { profile } = req.body;
        
        // 1. Store resume in Vector DB (RAG Prep)
        const resumeText = `${profile.summary} \n ${profile.experience.map((e: any) => `${e.role} at ${e.company}: ${e.description}`).join('\n')}`;
        
        try {
            await vectorStore.addDocument(resumeText, {
                role: profile.targetJobTitle || "General",
                type: "resume_current"
            });
            console.log("Resume added to vector DB");
        } catch (e) {
            console.warn("Vector DB store failed:", e);
        }

        // 2. Perform Analysis with Gemini
        const analysisSchema = {
            type: SchemaType.OBJECT,
            properties: {
            refinedExperience: {
                type: SchemaType.ARRAY,
                items: {
                type: SchemaType.OBJECT,
                properties: {
                    id: { type: SchemaType.STRING },
                    refinedBullets: { 
                    type: SchemaType.ARRAY, 
                    items: { type: SchemaType.STRING },
                    description: "Bullet points rewritten in the XYZ format (Accomplished [X] as measured by [Y], by doing [Z])."
                    }
                },
                propertyOrdering: ["id", "refinedBullets"]
                },
            },
            refinedProjects: {
                type: SchemaType.ARRAY,
                items: {
                type: SchemaType.OBJECT,
                properties: {
                    id: { type: SchemaType.STRING },
                    refinedBullets: { 
                    type: SchemaType.ARRAY, 
                    items: { type: SchemaType.STRING },
                    description: "Bullet points rewritten in the XYZ format."
                    }
                },
                propertyOrdering: ["id", "refinedBullets"]
                },
            },
            coverLetter: {
                type: SchemaType.STRING,
                description: "A professional cover letter tailored to the job description and company."
            },
            atsScore: {
                type: SchemaType.INTEGER,
                description: "A score from 0 to 100 indicating ATS compatibility."
            },
            sectionScores: {
                type: SchemaType.OBJECT,
                properties: {
                impact: { type: SchemaType.INTEGER, description: "0-100 score on quantifiable impact." },
                keywords: { type: SchemaType.INTEGER, description: "0-100 score on keyword matching." },
                structure: { type: SchemaType.INTEGER, description: "0-100 score on resume structure." }
                },
                propertyOrdering: ["impact", "keywords", "structure"]
            },
            overallFeedback: {
                type: SchemaType.ARRAY,
                items: { type: SchemaType.STRING },
                description: "General feedback on the resume."
            },
            criticalIssues: {
                type: SchemaType.ARRAY,
                items: { type: SchemaType.STRING },
                description: "Critical missing elements or formatting errors."
            }
            },
            required: ["refinedExperience", "refinedProjects", "coverLetter", "atsScore", "sectionScores", "overallFeedback", "criticalIssues"],
            propertyOrdering: ["refinedExperience", "refinedProjects", "coverLetter", "atsScore", "sectionScores", "overallFeedback", "criticalIssues"]
        };

        // Clean profile for prompt
        const cleanProfile = {
            ...profile,
            experience: profile.experience.map(({ refinedBullets, ...rest }: any) => rest),
            projects: profile.projects.map(({ refinedBullets, ...rest }: any) => rest),
            customSections: profile.customSections,
        };
  
        const prompt = `
        You are a strict ATS (Applicant Tracking System) Algorithm and Expert Resume Writer.
        
        I will provide you with a candidate's profile and optionally a target job description.
        
        Your tasks are:
        1. REWRITE the "description" fields for Experience and Projects into the "XYZ Formula" (Accomplished [X] as measured by [Y], by doing [Z]). Make them punchy, quantifiable, and action-oriented. Return these as "refinedBullets".
        2. GENERATE a tailored Cover Letter based on the profile and the provided Job Description (if any).
        3. ANALYZE the resume for ATS compatibility. 
        
        CRITICAL: You MUST return the "refinedExperience" and "refinedProjects" arrays with the EXACT matching "id" from the input so I can map them back to the UI. Do not generate new IDs.
        
        Candidate Profile:
        ${JSON.stringify(cleanProfile, null, 2)}
      `;
  
      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash-exp",
        contents: {
            parts: [{ text: prompt }]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: analysisSchema,
        },
      });
  
      const text = response.text();
      // Ensure we parse the text safely if possible, though responseSchema should guarantee JSON
      let cleanedText = text;
      try {
          // Sometimes schema-mode returns wrapped markdown
          if (text.trim().startsWith('```json')) {
              cleanedText = text.replace(/```json/g, '').replace(/```/g, '').trim();
          }
      } catch (e) {}

      res.json(JSON.parse(cleanedText));

    } catch (error: any) {
        console.error("Analysis error:", error);
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
    console.log(`Vector Database (Simple Local) initialized.`);
});
