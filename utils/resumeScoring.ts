// ============================================
// Resume Scoring & Skill Gap Utilities
// ============================================

// --- Types ---

export type BulletLabel = "strong" | "medium" | "weak";

export interface BulletScore {
  text: string;
  score: number;
  label: BulletLabel;
}

export interface SkillGapResult {
  matchPercentage: number;
  missingSkills: string[];
  matchedSkills: string[];
}

// --- Constants ---

const STRONG_ACTION_VERBS = new Set([
  "built",
  "led",
  "designed",
  "optimized",
  "implemented",
  "reduced",
  "increased",
  "developed",
  "spearheaded",
  "architected",
  "orchestrated",
  "engineered",
  "streamlined",
  "pioneered",
  "delivered",
  "launched",
  "managed",
  "created",
  "automated",
  "improved",
  "scaled",
  "migrated",
  "refactored",
  "deployed",
  "integrated",
  "mentored",
  "established",
  "transformed",
  "accelerated",
]);

const MEASURABLE_PATTERNS =
  /(\d+%|\$\d+|\dx|\d+x|kpi|revenue|roi|conversion|retention|\d+\+?\s*(users|customers|clients|projects|teams|members|products|applications|services|endpoints))/i;

const VAGUE_PHRASES = [
  "responsible for",
  "worked on",
  "helped with",
  "assisted with",
  "involved in",
  "participated in",
  "tasked with",
  "duties included",
  "in charge of",
];

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "but",
  "in",
  "on",
  "at",
  "to",
  "for",
  "of",
  "with",
  "by",
  "from",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "have",
  "has",
  "had",
  "do",
  "does",
  "did",
  "will",
  "would",
  "could",
  "should",
  "may",
  "might",
  "can",
  "shall",
  "must",
  "not",
  "no",
  "nor",
  "so",
  "yet",
  "both",
  "each",
  "few",
  "more",
  "most",
  "other",
  "some",
  "such",
  "than",
  "too",
  "very",
  "just",
  "about",
  "above",
  "after",
  "again",
  "all",
  "also",
  "am",
  "any",
  "as",
  "because",
  "before",
  "between",
  "during",
  "here",
  "how",
  "if",
  "into",
  "it",
  "its",
  "me",
  "my",
  "new",
  "now",
  "only",
  "our",
  "out",
  "own",
  "over",
  "per",
  "same",
  "she",
  "he",
  "then",
  "there",
  "these",
  "they",
  "this",
  "those",
  "through",
  "under",
  "until",
  "up",
  "us",
  "we",
  "what",
  "when",
  "where",
  "which",
  "while",
  "who",
  "whom",
  "why",
  "you",
  "your",
  "able",
  "across",
  "etc",
  "using",
  "use",
  "like",
  "well",
  "work",
  "working",
  "ensure",
  "including",
  "within",
  "via",
  "based",
  "need",
  "needs",
  "want",
  "looking",
  "join",
  "team",
  "teams",
  "company",
  "role",
  "position",
  "experience",
  "years",
  "year",
  "strong",
  "good",
  "great",
  "excellent",
  "knowledge",
  "skills",
  "skill",
  "understanding",
  "ability",
  "requirements",
  "required",
  "preferred",
  "plus",
  "bonus",
  "ideal",
  "minimum",
  "least",
]);

// --- Bullet Scoring ---

export function splitIntoBullets(resumeText: string): string[] {
  return resumeText
    .split(/[\n\r]+|•|▪|►|■|–\s/)
    .map((b) => b.trim())
    .filter((b) => b.length > 5);
}

export function scoreBullet(text: string): BulletScore {
  let score = 0;

  // +2 for measurable numbers
  if (MEASURABLE_PATTERNS.test(text)) {
    score += 2;
  }

  // +1 for strong action verbs (check first word and all words)
  const words = text.toLowerCase().split(/\s+/);
  if (words.some((w) => STRONG_ACTION_VERBS.has(w.replace(/[^a-z]/g, "")))) {
    score += 1;
  }

  // -1 if sentence length > 25 words
  if (words.length > 25) {
    score -= 1;
  }

  // -2 for vague phrases
  const lowerText = text.toLowerCase();
  if (VAGUE_PHRASES.some((phrase) => lowerText.includes(phrase))) {
    score -= 2;
  }

  // Classify
  let label: BulletLabel;
  if (score >= 2) {
    label = "strong";
  } else if (score >= 0) {
    label = "medium";
  } else {
    label = "weak";
  }

  return { text, score, label };
}

export function scoreResumeBullets(resumeText: string): BulletScore[] {
  const bullets = splitIntoBullets(resumeText);
  return bullets.map(scoreBullet);
}

// --- Skill Gap Analysis ---

function extractKeywords(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s\+\#\.\/\-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));

  // Capture multi-word tech terms (2 grams)
  const bigrams: string[] = [];
  const wordsArr = text
    .toLowerCase()
    .replace(/[^a-z0-9\s\+\#\.\/\-]/g, " ")
    .split(/\s+/);
  for (let i = 0; i < wordsArr.length - 1; i++) {
    const bigram = `${wordsArr[i]} ${wordsArr[i + 1]}`;
    if (!STOP_WORDS.has(wordsArr[i]) && !STOP_WORDS.has(wordsArr[i + 1])) {
      bigrams.push(bigram);
    }
  }

  // Count frequency and keep terms that appear at least once
  const freq = new Map<string, number>();
  for (const w of words) {
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  for (const bg of bigrams) {
    freq.set(bg, (freq.get(bg) || 0) + 1);
  }

  // Return unique keywords sorted by frequency desc
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word)
    .filter((w) => w.length > 1);
}

export function analyzeSkillGap(
  resumeText: string,
  jobDescription: string,
): SkillGapResult {
  const jobKeywords = extractKeywords(jobDescription);
  const resumeKeywordsSet = new Set(extractKeywords(resumeText));
  const resumeTextLower = resumeText.toLowerCase();

  // Deduplicate job keywords
  const uniqueJobKeywords = [...new Set(jobKeywords)];

  // Keep only meaningful tech-like keywords (filter out common generic words)
  const filteredJobKeywords = uniqueJobKeywords
    .filter((kw) => {
      // Must not be a stop word
      if (STOP_WORDS.has(kw)) return false;
      // Must be at least 2 chars
      if (kw.length < 2) return false;
      return true;
    })
    .slice(0, 40); // Cap at 40 keywords to stay meaningful

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const kw of filteredJobKeywords) {
    if (resumeKeywordsSet.has(kw) || resumeTextLower.includes(kw)) {
      matchedSkills.push(kw);
    } else {
      missingSkills.push(kw);
    }
  }

  const total = filteredJobKeywords.length;
  const matchPercentage =
    total > 0 ? Math.round((matchedSkills.length / total) * 100) : 0;

  return {
    matchPercentage,
    matchedSkills: [...new Set(matchedSkills)],
    missingSkills: [...new Set(missingSkills)],
  };
}
