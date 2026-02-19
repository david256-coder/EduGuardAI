import OpenAI from "openai";

let openai: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!openai) {
    if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
      throw new Error("OpenAI API key is not configured. AI detection features are unavailable.");
    }
    openai = new OpenAI({
      apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
      baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
    });
  }
  return openai;
}

export interface AIAnalysisResult {
  aiScore: number;
  confidenceLow: number;
  confidenceHigh: number;
  severityLevel: string;
  flaggedSections: Array<{ text: string; reason: string; confidence: number }>;
  analysisReport: {
    summary: string;
    patterns: string[];
    recommendation: string;
  };
}

export type SupportedLanguage = "english" | "hindi";

function getLanguageSpecificPrompt(language: SupportedLanguage): string {
  const baseJsonFormat = `{
  "aiScore": <number 0-100, representing percentage of AI-generated content>,
  "confidenceLow": <number, lower bound of confidence interval>,
  "confidenceHigh": <number, upper bound of confidence interval>,
  "severityLevel": <"low" | "moderate" | "high" | "critical">,
  "detectedLanguage": "<the primary language detected in the submission>",
  "flaggedSections": [
    {
      "text": "<exact excerpt from the submission that appears AI-generated, max 200 chars>",
      "reason": "<brief explanation of why this section was flagged>",
      "confidence": <number 0-100>
    }
  ],
  "analysisReport": {
    "summary": "<2-3 sentence summary of the analysis findings>",
    "patterns": ["<list of specific patterns detected>"],
    "recommendation": "<recommended action for faculty>"
  }
}`;

  const hindiIndicators = language === "hindi" ? `

Hindi/Devanagari-specific AI indicators:
- Overly formal or Shudh Hindi (शुद्ध हिंदी) that real students rarely use in academic writing
- Unnaturally consistent use of Sanskrit-derived vocabulary instead of common Hinglish or colloquial terms
- Lack of code-mixing (Hindi-English) which is natural for Indian students
- Perfect Matra (मात्रा) placement without typical informal shortcuts
- Generic Hindi phrasing that sounds like a textbook rather than natural student writing
- Absence of regional dialect influence or local expressions
- Overly structured Devanagari text with uniform sentence patterns
- Use of formal conjunctions (अतः, इसलिए, तथापि) where students would normally use simpler ones
- Absence of transliterated English technical terms that students commonly use

Hindi-specific human indicators:
- Natural code-mixing between Hindi and English (Hinglish), common among Indian university students
- Regional expressions or dialect-influenced phrasing
- Informal shortcuts in Devanagari writing
- Use of transliterated English words for technical concepts
- Personal anecdotes referencing Indian contexts
- Colloquial expressions and conversational tone
- Minor spelling variations common in Hindi typing` : "";

  return `You are an advanced AI content detection engine for academic integrity. Your role is to analyze student submissions and determine the likelihood of AI-generated content.

${language === "hindi" ? "You are specifically trained to analyze Hindi (हिंदी) and Hinglish (Hindi-English mixed) academic submissions. The submission may be in Devanagari script, romanized Hindi, or a mix of Hindi and English." : ""}

Analyze the provided text and return a JSON response with these exact fields:
${baseJsonFormat}

Consider these indicators of AI-generated content:
- Uniform, polished writing without natural variations
- Perfect grammar with no colloquialisms
- Generic or templated phrasing
- Lack of personal anecdotes or specific examples
- Overly structured arguments without organic flow
- Repetitive transitional phrases
- Absence of discipline-specific jargon or nuance
- Unusually consistent paragraph lengths
- Hedge words typical of LLMs${hindiIndicators}

Also consider these indicators of human-written content:
- Personal voice and unique perspective
- Grammatical imperfections natural to the writer's level
- Specific, contextual examples
- Emotional or subjective statements
- Varying sentence complexity
- Domain-specific terminology used naturally

Provide honest, balanced analysis. A score of 0-20 is low risk, 21-50 is moderate, 51-75 is high, and 76-100 is critical.
Flag at least 1-3 specific sections with explanations.
Be precise and fair in your assessment.
${language === "hindi" ? "Provide the summary and recommendation in English, but quote flagged sections in their original language (Hindi/Devanagari or Hinglish as they appear)." : ""}`;
}

export async function analyzeSubmission(content: string, language: SupportedLanguage = "english"): Promise<AIAnalysisResult> {
  const systemPrompt = getLanguageSpecificPrompt(language);

  const userPrompt = language === "hindi"
    ? `Analyze the following student submission written in Hindi/Hinglish for AI-generated content:\n\n---\n${content}\n---`
    : `Analyze the following student submission for AI-generated content:\n\n---\n${content}\n---`;

  const client = getOpenAIClient();
  const response = await client.chat.completions.create({
    model: "gpt-5-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
    max_completion_tokens: 2048,
  });

  const resultText = response.choices[0]?.message?.content || "{}";

  try {
    const result = JSON.parse(resultText);
    return {
      aiScore: Math.min(100, Math.max(0, result.aiScore || 0)),
      confidenceLow: result.confidenceLow || Math.max(0, (result.aiScore || 0) - 10),
      confidenceHigh: result.confidenceHigh || Math.min(100, (result.aiScore || 0) + 10),
      severityLevel: result.severityLevel || "low",
      flaggedSections: result.flaggedSections || [],
      analysisReport: {
        summary: result.analysisReport?.summary || "Analysis complete.",
        patterns: result.analysisReport?.patterns || [],
        recommendation: result.analysisReport?.recommendation || "Review the submission manually.",
      },
    };
  } catch {
    return {
      aiScore: 0,
      confidenceLow: 0,
      confidenceHigh: 0,
      severityLevel: "low",
      flaggedSections: [],
      analysisReport: {
        summary: "Unable to parse analysis results.",
        patterns: [],
        recommendation: "Manual review recommended.",
      },
    };
  }
}
