const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const Groq = require('groq-sdk');
const pdfParse = require('pdf-parse');
const path = require('path');
const fs = require('fs');

// Load env from root
dotenv.config({ path: path.join(__dirname, '../.env') });

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

const PORT = 3001;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

if (!GROQ_API_KEY) {
    console.error("GROQ_API_KEY is missing in .env");
    process.exit(1);
}

const groq = new Groq({ apiKey: GROQ_API_KEY });

// --- Simple Local Vector Store (Text-based similarity) ---
const DB_FILE = path.join(__dirname, 'vector_db.json');

class SimpleVectorStore {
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

    addDocument(text, metadata) {
        const doc = {
            id: Math.random().toString(36).substring(7),
            text,
            metadata,
            keywords: this.extractKeywords(text)
        };
        this.documents.push(doc);
        this.save();
        return doc;
    }

    search(queryText, topK = 3) {
        const queryKeywords = this.extractKeywords(queryText);
        
        const results = this.documents.map(doc => {
            const similarity = this.keywordSimilarity(queryKeywords, doc.keywords);
            return { ...doc, score: similarity };
        });

        results.sort((a, b) => b.score - a.score);
        return results.slice(0, topK);
    }

    extractKeywords(text) {
        return text.toLowerCase()
            .replace(/[^a-z0-9\s]/g, '')
            .split(/\s+/)
            .filter(w => w.length > 3);
    }

    keywordSimilarity(setA, setB) {
        const intersection = setA.filter(w => setB.includes(w));
        return intersection.length / Math.max(setA.length, setB.length, 1);
    }
}

const vectorStore = new SimpleVectorStore();

// --- Helper: Extract text from PDF ---
async function extractTextFromPDF(base64Data) {
    const buffer = Buffer.from(base64Data, 'base64');
    const data = await pdfParse(buffer);
    return data.text;
}

// --- Routes ---

app.get('/', (req, res) => {
    res.send({ status: 'ok', message: 'ResumeAI Backend is running (Groq)' });
});

// =============================================
// PARSE RESUME ENDPOINT
// =============================================
app.post('/api/parse-resume', async (req, res) => {
    try {
        const { base64Data, mimeType } = req.body;
        
        if (!base64Data || !mimeType) {
            return res.status(400).json({ error: "Missing base64Data or mimeType" });
        }

        console.log(`[PARSE] Received resume. Mime: ${mimeType}, Data length: ${base64Data.length}`);
        
        // Step 1: Extract text from the PDF
        let resumeText = "";
        try {
            resumeText = await extractTextFromPDF(base64Data);
            console.log(`[PARSE] Extracted ${resumeText.length} chars from PDF`);
        } catch (pdfErr) {
            console.error("[PARSE] PDF extraction failed:", pdfErr.message);
            return res.status(400).json({ error: "Could not extract text from PDF. Make sure the file is a valid PDF." });
        }

        if (!resumeText || resumeText.trim().length < 10) {
            return res.status(400).json({ error: "PDF appears to be empty or contains only images (scanned PDFs are not supported)." });
        }

        // Step 2: Send extracted text to Groq for structured parsing
        const chatCompletion = await groq.chat.completions.create({
            messages: [
                {
                    role: "system",
                    content: `You are a professional resume parser. You extract structured information from resume text and return valid JSON. Always return ONLY a valid JSON object, no markdown, no explanation.`
                },
                {
                    role: "user",
                    content: `Extract the following information from this resume text and return ONLY valid JSON:

{
  "fullName": "",
  "email": "",
  "phone": "",
  "linkedin": "",
  "website": "",
  "location": "",
  "summary": "",
  "skills": "comma separated string of all skills",
  "experience": [
    { "company": "", "role": "", "startDate": "", "endDate": "", "description": "preserve bullet points" }
  ],
  "projects": [
    { "name": "", "technologies": "", "description": "preserve bullet points" }
  ],
  "education": [
    { "institution": "", "degree": "", "year": "" }
  ]
}

If a field is not found, use empty string "" or empty array [].

RESUME TEXT:
${resumeText}`
                }
            ],
            model: "llama-3.3-70b-versatile",
            temperature: 0.1,
            max_tokens: 4096,
            response_format: { type: "json_object" }
        });

        const responseText = chatCompletion.choices[0]?.message?.content;
        console.log(`[PARSE] Groq response received. Length: ${responseText ? responseText.length : 0}`);

        if (!responseText) throw new Error("No response from Groq");

        const parsed = JSON.parse(responseText);
        console.log(`[PARSE] Successfully parsed. Name: ${parsed.fullName || 'N/A'}`);
        res.json(parsed);

    } catch (error) {
        console.error("[PARSE] Error:", error.message || error);
        res.status(500).json({ error: error.message || "Parse failed" });
    }
});

// =============================================
// ANALYZE RESUME ENDPOINT
// =============================================
app.post('/api/analyze-resume', async (req, res) => {
    try {
        const { profile } = req.body;
        
        // 1. Store resume in Vector DB
        const resumeText = `${profile.summary || ''} \n ${(profile.experience || []).map(e => `${e.role} at ${e.company}: ${e.description}`).join('\n')}`;
        
        try {
            vectorStore.addDocument(resumeText, {
                role: profile.targetJobTitle || "General",
                type: "resume_current"
            });
            console.log("[ANALYZE] Resume added to vector DB");
        } catch (e) {
            console.warn("[ANALYZE] Vector DB store failed (non-critical):", e.message);
        }

        // 2. Clean profile for prompt
        const cleanProfile = {
            ...profile,
            experience: (profile.experience || []).map(({ refinedBullets, ...rest }) => rest),
            projects: (profile.projects || []).map(({ refinedBullets, ...rest }) => rest),
            customSections: profile.customSections,
        };
  
        // 3. Call Groq for analysis and improvement
        const chatCompletion = await groq.chat.completions.create({
            messages: [
                {
                    role: "system",
                    content: `You are an elite Resume Optimization AI. Your PRIMARY GOAL is to IMPROVE the resume so that it scores ABOVE 80 on ATS compatibility. You aggressively enhance every section. You always return ONLY valid JSON.`
                },
                {
                    role: "user",
                    content: `Analyze AND IMPROVE the following resume profile. Your goal is to make the ATS score ABOVE 80.

IMPROVEMENT TASKS:
1. REWRITE ALL experience bullet points using the XYZ Formula: "Accomplished [X] as measured by [Y], by doing [Z]"
   - Add specific metrics (%, $, numbers) even if estimated. Example: "Improved system performance by 40% by implementing caching layer, reducing server response time from 800ms to 200ms"
   - Use strong action verbs: Spearheaded, Architected, Orchestrated, Engineered, Optimized, Streamlined, Pioneered
   - Each experience should have 3-4 refined bullets minimum

2. REWRITE ALL project bullet points similarly with impact-driven language and metrics.

3. GENERATE a "refinedSummary" - an improved Professional Summary that:
   - Is 3-4 sentences long
   - Leads with years of experience and core expertise
   - Includes 3-5 key technical skills/buzzwords relevant to their field
   - Mentions a quantifiable achievement
   - Example: "Results-driven Software Engineer with 3+ years of experience in full-stack development, specializing in React, Node.js, and cloud architectures. Proven track record of delivering scalable applications serving 100K+ users. Passionate about building high-performance systems and driving engineering excellence."

4. GENERATE "refinedSkills" - an improved skills string that:
   - Includes all original skills
   - ADDS missing ATS-critical keywords based on their experience (frameworks, tools, methodologies)
   - Groups by category: "Languages: Python, JavaScript, TypeScript | Frameworks: React, Node.js, Express | Tools: Git, Docker, AWS | Methodologies: Agile, CI/CD, TDD"

5. GENERATE a professional Cover Letter with this format:
   - Date: February 11, 2026
   - Candidate contact info
   - "Dear Hiring Manager,"
   - 3-4 strong paragraphs highlighting achievements with metrics
   - "Sincerely," and candidate name
   Use "\\n" for line breaks.

6. SCORE the IMPROVED resume (after your enhancements). The score should reflect the quality AFTER your improvements are applied. Target 80+.
   - Impact: Does it show quantifiable results?
   - Keywords: Does it contain relevant industry keywords?
   - Structure: Is it well-organized with proper sections?

CRITICAL: Return "refinedExperience" and "refinedProjects" arrays with the EXACT matching "id" from the input.

Return this exact JSON structure:
{
  "refinedExperience": [
    { "id": "matching_id_from_input", "refinedBullets": ["strong bullet 1", "strong bullet 2", "strong bullet 3"] }
  ],
  "refinedProjects": [
    { "id": "matching_id_from_input", "refinedBullets": ["strong bullet 1", "strong bullet 2"] }
  ],
  "refinedSummary": "Improved professional summary with metrics and keywords",
  "refinedSkills": "Optimized skills string with ATS keywords grouped by category",
  "coverLetter": "February 11, 2026\\n\\nCandidate Name\\nemail\\nphone\\n\\nDear Hiring Manager,\\n\\nParagraph 1...\\n\\nParagraph 2...\\n\\nParagraph 3...\\n\\nSincerely,\\nCandidate Name",
  "atsScore": 85,
  "sectionScores": {
    "impact": 82,
    "keywords": 85,
    "structure": 88
  },
  "overallFeedback": ["positive feedback about improvements made", "suggestion for further improvement"],
  "criticalIssues": ["any remaining issues to address manually"]
}

Candidate Profile:
${JSON.stringify(cleanProfile, null, 2)}`
                }
            ],
            model: "llama-3.3-70b-versatile",
            temperature: 0.3,
            max_tokens: 8192,
            response_format: { type: "json_object" }
        });

        const responseText = chatCompletion.choices[0]?.message?.content;
        if (!responseText) throw new Error("No response from Groq");

        const data = JSON.parse(responseText);
        console.log(`[ANALYZE] Success. ATS Score: ${data.atsScore}`);
        res.json(data);

    } catch (error) {
        console.error("[ANALYZE] Error:", error.message || error);
        res.status(500).json({ error: error.message || "Analysis failed" });
    }
});

// =============================================
// OPTIMIZE RESUME ENDPOINT (GenAI Rewrite)
// =============================================
app.post('/api/optimize-resume', async (req, res) => {
    try {
        const { originalResume, jobDescription, missingSkills, profile } = req.body;

        if (!originalResume || !jobDescription) {
            return res.status(400).json({ error: "Missing originalResume or jobDescription" });
        }

        console.log(`[OPTIMIZE] Received request. Resume length: ${originalResume.length}, Missing skills: ${(missingSkills || []).length}`);

        // If we have a structured profile, we can do a much better job
        const userContent = profile 
            ? `Rewrite this resume to optimize it for the following job description.
              
              CURRENT PROFILE:
              ${JSON.stringify(profile)}

              JOB DESCRIPTION:
              ${jobDescription}

              MISSING SKILLS TO INCORPORATE:
              ${(missingSkills || []).join(', ')}`
            : `Rewrite this resume text to optimize it for the following job description.
            
              ORIGINAL RESUME:
              ${originalResume}

              JOB DESCRIPTION:
              ${jobDescription}

              MISSING SKILLS TO INCORPORATE:
              ${(missingSkills || []).join(', ')}`;

        const chatCompletion = await groq.chat.completions.create({
            messages: [
                {
                    role: "system",
                    content: `You are a professional resume optimization expert. You rewrite resumes to maximize ATS compatibility and impact. You always return ONLY valid JSON.`
                },
                {
                    role: "user",
                    content: `${userContent}

RULES:
1. Rewrite ALL bullet points using strong action verbs and quantifiable metrics (XYZ Formula).
2. Naturally weave in missing skills where they genuinely fit.
3. Remove vague phrases.
4. Return a "structuredData" object that perfectly matches the input profile structure (same IDs if possible, or new ones).
5. Also return "optimizedResume" as a clean text representation.

Return this EXACT JSON structure:
{
  "optimizedResume": "Full text string of the resume...",
  "structuredData": {
    "summary": "Rewritten summary...",
    "skills": "Rewritten skills string...",
    "experience": [
      { "id": "use_original_id_if_available", "company": "...", "role": "...", "startDate": "...", "endDate": "...", "description": "Rewritten XYZ bullet points here..." }
    ],
    "projects": [
      { "id": "use_original_id", "name": "...", "technologies": "...", "description": "Rewritten description..." }
    ]
  }
}`
                }
            ],
            model: "llama-3.3-70b-versatile",
            temperature: 0.4,
            max_tokens: 8192,
            response_format: { type: "json_object" }
        });

        const responseText = chatCompletion.choices[0]?.message?.content;
        if (!responseText) throw new Error("No response from Groq");

        const data = JSON.parse(responseText);
        console.log(`[OPTIMIZE] Success. Optimized resume length: ${(data.optimizedResume || '').length}`);
        res.json(data);

    } catch (error) {
        console.error("[OPTIMIZE] Error:", error.message || error);
        res.status(500).json({ error: error.message || "Optimization failed" });
    }
});

// --- Start Server ---
const server = app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
    console.log(`Using Groq API with model: llama-3.3-70b-versatile`);
    console.log(`Vector Database (Simple Local) initialized.`);
});

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log(`Port ${PORT} is already in use. The backend is likely already running.`);
        console.log(`If you need to restart, run: taskkill /F /IM node.exe`);
        console.log(`Then try again: npm start`);
        process.exit(0);
    } else {
        throw err;
    }
});
