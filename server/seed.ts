import { db } from "./db";
import { submissions, policies, auditLogs } from "@shared/schema";
import { sql } from "drizzle-orm";

export async function seedDatabase() {
  const checkResult = await db.execute(sql`SELECT COUNT(*) as count FROM submissions`);
  const count = Number((checkResult as any).rows?.[0]?.count ?? (checkResult as any)[0]?.count ?? 0);
  if (count > 0) return;

  console.log("[SEED] Seeding database with sample data...");

  const samplePolicies = [
    {
      userId: "system",
      name: "No AI for Final Exams",
      description: "AI-generated content is strictly prohibited in all final examination submissions. Any AI involvement above the threshold will result in automatic flagging.",
      department: "All",
      allowedUseCase: "No AI usage allowed",
      maxAiScore: 15,
      isActive: true,
    },
    {
      userId: "system",
      name: "CS Department - Research Assistance",
      description: "Computer Science students may use AI for brainstorming and initial research, but final drafts must be original work.",
      department: "Computer Science",
      allowedUseCase: "Brainstorming and research only",
      maxAiScore: 35,
      isActive: true,
    },
    {
      userId: "system",
      name: "Humanities Writing Standard",
      description: "Humanities submissions may use AI for grammar checking only. Content generation is not permitted.",
      department: "Humanities",
      allowedUseCase: "Grammar and editing only",
      maxAiScore: 25,
      isActive: true,
    },
  ];

  await db.insert(policies).values(samplePolicies);

  const sampleSubmissions = [
    {
      userId: "system",
      studentName: "Aarav Sharma",
      studentEmail: "aarav.sharma@iitpatna.ac.in",
      courseName: "CS301 - Machine Learning",
      assignmentTitle: "Neural Network Architecture Analysis",
      department: "Computer Science",
      content: "The evolution of neural network architectures has been a fascinating journey in the field of artificial intelligence. From the perceptron model proposed by Rosenblatt in 1958 to the transformer architectures that power modern language models, each advancement has brought us closer to achieving human-level understanding of complex patterns...",
      aiScore: 72.5,
      confidenceLow: 67.2,
      confidenceHigh: 77.8,
      status: "flagged",
      severityLevel: "high",
      flaggedSections: [
        { text: "The evolution of neural network architectures has been a fascinating journey in the field of artificial intelligence.", reason: "Generic introductory phrasing typical of AI-generated content", confidence: 85 },
        { text: "each advancement has brought us closer to achieving human-level understanding", reason: "Templated transitional language without personal insight", confidence: 78 },
      ],
      analysisReport: {
        summary: "The submission shows strong indicators of AI-assisted drafting. The writing style is consistently polished with uniform paragraph structures and lacks personal academic voice.",
        patterns: ["Uniform sentence structure", "Generic transitional phrases", "Lack of personal perspective", "Overly polished grammar"],
        recommendation: "Schedule a one-on-one review with the student to discuss the submission and verify understanding of the material.",
      },
    },
    {
      userId: "system",
      studentName: "Priya Patel",
      studentEmail: "priya.patel@iitpatna.ac.in",
      courseName: "HU201 - Ethics in Technology",
      assignmentTitle: "AI Ethics Case Study",
      department: "Humanities",
      content: "In my experience working at the campus tech lab last semester, I noticed how differently students approach AI tools. Some use them as glorified spellcheckers while others practically let ChatGPT write their entire assignments. This observation got me thinking about the ethical implications...",
      aiScore: 18.3,
      confidenceLow: 14.1,
      confidenceHigh: 22.5,
      status: "cleared",
      severityLevel: "low",
      flaggedSections: [
        { text: "the ethical implications of widespread AI adoption in educational settings", reason: "Common phrase in AI discussions, but used naturally in context", confidence: 32 },
      ],
      analysisReport: {
        summary: "The submission appears to be primarily human-written. Personal anecdotes and specific campus references suggest authentic student work.",
        patterns: ["Personal voice present", "Specific contextual examples", "Natural writing variations"],
        recommendation: "No further action needed. The submission demonstrates original thought.",
      },
    },
    {
      userId: "system",
      studentName: "Rahul Kumar",
      studentEmail: "rahul.kumar@iitpatna.ac.in",
      courseName: "MA401 - Statistics",
      assignmentTitle: "Bayesian Inference Report",
      department: "Mathematics",
      content: "Bayesian inference provides a mathematical framework for updating probabilities based on new evidence. The core concept revolves around Bayes' theorem, which states that the posterior probability is proportional to the likelihood times the prior probability...",
      aiScore: 45.8,
      confidenceLow: 40.3,
      confidenceHigh: 51.3,
      status: "analyzed",
      severityLevel: "moderate",
      flaggedSections: [
        { text: "Bayesian inference provides a mathematical framework for updating probabilities based on new evidence.", reason: "Textbook-like definition commonly found in AI-generated content", confidence: 65 },
        { text: "The core concept revolves around Bayes' theorem", reason: "Standard phrasing without unique perspective", confidence: 55 },
      ],
      analysisReport: {
        summary: "The submission contains a mix of potentially AI-assisted and original content. Technical definitions appear templated while analysis sections show more personal understanding.",
        patterns: ["Mixed writing quality", "Textbook-like definitions", "Some original analysis present"],
        recommendation: "Review with moderate concern. The student may have used AI for initial definitions but contributed original analysis.",
      },
    },
    {
      userId: "system",
      studentName: "Sneha Gupta",
      studentEmail: "sneha.gupta@iitpatna.ac.in",
      courseName: "PH301 - Quantum Computing",
      assignmentTitle: "Quantum Entanglement Essay",
      department: "Physics",
      content: "Quantum entanglement, a phenomenon that Albert Einstein famously referred to as 'spooky action at a distance,' represents one of the most counterintuitive aspects of quantum mechanics. When two particles become entangled, measuring the state of one particle instantaneously determines the state of the other, regardless of the distance between them...",
      aiScore: 89.2,
      confidenceLow: 85.6,
      confidenceHigh: 92.8,
      status: "flagged",
      severityLevel: "critical",
      flaggedSections: [
        { text: "Quantum entanglement, a phenomenon that Albert Einstein famously referred to as 'spooky action at a distance,' represents one of the most counterintuitive aspects of quantum mechanics.", reason: "Highly templated opening sentence found verbatim in many AI outputs", confidence: 95 },
        { text: "measuring the state of one particle instantaneously determines the state of the other, regardless of the distance between them", reason: "Standard textbook explanation without unique interpretation", confidence: 88 },
      ],
      analysisReport: {
        summary: "High confidence that this submission is predominantly AI-generated. The entire essay follows a templated structure with no personal voice or original insights.",
        patterns: ["Templated opening", "Uniform paragraph structure", "No personal examples", "Perfect grammar throughout", "Standard explanations without depth"],
        recommendation: "Immediate faculty review required. Consider scheduling an oral examination to verify student understanding.",
      },
    },
  ];

  await db.insert(submissions).values(sampleSubmissions);

  await db.insert(auditLogs).values([
    { userId: "system", action: "system_init", entityType: "system", details: { message: "EduGuard AI system initialized with seed data" } },
    { userId: "system", action: "policy_created", entityType: "policy", entityId: 1, details: { name: "No AI for Final Exams" } },
    { userId: "system", action: "submission_analyzed", entityType: "submission", entityId: 1, details: { score: 72.5, status: "flagged" } },
    { userId: "system", action: "submission_analyzed", entityType: "submission", entityId: 2, details: { score: 18.3, status: "cleared" } },
    { userId: "system", action: "submission_flagged", entityType: "submission", entityId: 4, details: { score: 89.2, severity: "critical" } },
  ]);

  console.log("[SEED] Database seeded successfully.");
}
