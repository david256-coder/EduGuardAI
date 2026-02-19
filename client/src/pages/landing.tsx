import { Shield, FileSearch, ScrollText, BarChart3, Zap, Lock, ChevronRight, Terminal, Upload, Cpu, ClipboardCheck, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useTheme } from "@/components/theme-provider";
import { Moon, Sun } from "lucide-react";

const features = [
  {
    icon: FileSearch,
    title: "AI Detection Engine",
    desc: "Advanced pattern analysis that goes beyond pass/fail. Get granular AI Involvement Scores with confidence intervals.",
  },
  {
    icon: Shield,
    title: "Policy Enforcement",
    desc: "Digitalize your institution's academic code. Configure rules like 'AI allowed for brainstorming, not drafting'.",
  },
  {
    icon: ScrollText,
    title: "Explainable Evidence",
    desc: "Audit Mode highlights suspicious sections with reasoning-based explanations. Transparent and fair.",
  },
  {
    icon: BarChart3,
    title: "Analytics Dashboard",
    desc: "High-level metrics for Department Heads and Deans. Track AI usage trends across departments.",
  },
  {
    icon: Zap,
    title: "Workflow Automation",
    desc: "Connect to make.com for automated alerts, submission processing, and compliance reporting.",
  },
  {
    icon: Lock,
    title: "Audit & Compliance",
    desc: "Immutable logs of all submissions, flags, and faculty decisions. Accreditation-ready documentation.",
  },
];

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-background retro-grid">
      <nav className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary flex items-center justify-center rounded-md">
              <Shield className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="retro-heading text-2xl tracking-wider">EduGuard AI</span>
          </div>
          <div className="flex items-center gap-2">
            <Button size="icon" variant="ghost" onClick={toggleTheme} data-testid="button-landing-theme">
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
            <Button variant="default" asChild data-testid="button-login">
              <a href="/auth">
                <Terminal className="w-4 h-4 mr-2" />
                Log In
              </a>
            </Button>
          </div>
        </div>
      </nav>

      <section className="py-16 md:py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 mb-6 border border-primary text-primary font-mono text-xs rounded-md">
                <span className="w-1.5 h-1.5 bg-primary rounded-full retro-pulse" />
                IIT PATNA CAPSTONE PROJECT
              </div>
              <h2 className="retro-heading text-5xl md:text-6xl lg:text-7xl leading-tight mb-6">
                AI Governance &<br />
                <span className="text-primary">Academic Integrity</span><br />
                Platform
              </h2>
              <p className="text-muted-foreground font-mono text-sm leading-relaxed mb-8 max-w-lg">
                Transition from reactive plagiarism detection to proactive AI governance. 
                Quantify AI involvement, enforce policies, and maintain audit-ready compliance.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="lg" asChild data-testid="button-get-started">
                  <a href="/auth">
                    Get Started
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </a>
                </Button>
                <Button size="lg" variant="outline" asChild data-testid="button-learn-more">
                  <a href="#features">
                    Learn More
                  </a>
                </Button>
              </div>
              <div className="flex items-center gap-4 mt-6 text-xs font-mono text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3 h-3" /> Secure by design
                </span>
                <span className="flex items-center gap-1.5">
                  <Zap className="w-3 h-3" /> AI-powered
                </span>
              </div>
            </div>

            <div className="relative">
              <Card className="retro-scanline">
                <div className="flex items-center gap-1.5 px-4 py-2 border-b border-border bg-muted">
                  <div className="w-2 h-2 rounded-full bg-red-400" />
                  <div className="w-2 h-2 rounded-full bg-yellow-400" />
                  <div className="w-2 h-2 rounded-full bg-green-400" />
                  <span className="ml-2 text-[10px] font-mono text-muted-foreground">eduguard_ai_terminal</span>
                </div>
                <CardContent className="p-4 font-mono text-xs space-y-2">
                  <p className="text-muted-foreground">$ eduguard analyze --file submission.pdf</p>
                  <p className="text-primary">[OK] Document loaded (2,847 words)</p>
                  <p className="text-primary">[OK] Running AI detection engine...</p>
                  <p className="text-yellow-500">[WARN] AI Involvement Score: 67.3%</p>
                  <p className="text-yellow-500">[WARN] Confidence: [62.1% - 72.5%]</p>
                  <p className="text-muted-foreground">$ eduguard flag --severity moderate</p>
                  <p className="text-primary">[OK] Submission flagged for review</p>
                  <p className="text-primary">[OK] Policy #3 triggered: "No AI drafting"</p>
                  <p className="text-muted-foreground">$ eduguard notify --webhook make.com</p>
                  <p className="text-green-500">[DONE] Faculty notified via automation</p>
                  <p className="text-muted-foreground">$ <span className="blink">_</span></p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="py-16 px-4 border-t border-border">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h3 className="retro-heading text-4xl mb-3">Core Modules</h3>
            <p className="text-muted-foreground font-mono text-sm max-w-md mx-auto">
              A central governance layer for academic workflows
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f, i) => (
              <Card key={i} className="hover-elevate">
                <CardContent className="p-5">
                  <div className="w-9 h-9 bg-primary/10 dark:bg-primary/20 flex items-center justify-center rounded-md mb-3">
                    <f.icon className="w-5 h-5 text-primary" />
                  </div>
                  <h4 className="retro-heading text-lg mb-2">{f.title}</h4>
                  <p className="text-xs text-muted-foreground font-mono leading-relaxed">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 px-4 border-t border-border">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h3 className="retro-heading text-4xl mb-3">How It Works</h3>
            <p className="text-muted-foreground font-mono text-sm max-w-md mx-auto">
              From submission to decision in four simple steps
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { step: "01", icon: Upload, title: "Submit", desc: "Students upload their work — PDF, DOCX, or plain text. Drag-and-drop or paste directly." },
              { step: "02", icon: Cpu, title: "Analyze", desc: "Our AI engine scans for patterns, assigns an involvement score with confidence intervals." },
              { step: "03", icon: ClipboardCheck, title: "Review", desc: "Faculty review flagged submissions with highlighted evidence and explainable reasoning." },
              { step: "04", icon: GraduationCap, title: "Decide", desc: "Make informed decisions backed by data. All actions logged for compliance and audit trails." },
            ].map((s, i) => (
              <div key={i} className="relative">
                <Card className="hover-elevate h-full">
                  <CardContent className="p-5">
                    <span className="retro-heading text-3xl text-primary/20 dark:text-primary/30 absolute top-3 right-4">{s.step}</span>
                    <div className="w-9 h-9 bg-primary/10 dark:bg-primary/20 flex items-center justify-center rounded-md mb-3">
                      <s.icon className="w-5 h-5 text-primary" />
                    </div>
                    <h4 className="retro-heading text-lg mb-2">{s.title}</h4>
                    <p className="text-xs text-muted-foreground font-mono leading-relaxed">{s.desc}</p>
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="py-8 px-4 border-t border-border">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            <span className="font-mono text-xs text-muted-foreground">EduGuard AI v1.0</span>
          </div>
          <p className="font-mono text-[10px] text-muted-foreground">
            Capstone Project - IIT Patna | Sachit Wadhawan | Feb 2026
          </p>
        </div>
      </footer>
    </div>
  );
}
