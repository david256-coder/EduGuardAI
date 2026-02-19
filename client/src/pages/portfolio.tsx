import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { RetroTerminalHeader, RetroStatusIndicator, RetroTag } from "@/components/retro-decorations";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Terminal, ArrowUp, ArrowDown, FileSearch, TrendingUp, AlertTriangle, BarChart3, Users } from "lucide-react";
import { Link } from "wouter";
import type { Submission } from "@shared/schema";

interface PortfolioStats {
  totalSubmissions: number;
  avgScore: number | null;
  improvement: number | null;
  flaggedRate: number;
  severityCounts: { low: number; moderate: number; high: number; critical: number };
  statusCounts: { analyzed: number; flagged: number; cleared: number; pending: number };
  departmentAverages: Array<{ department: string; avgScore: number; count: number }>;
  languageCounts: Record<string, number>;
  scoreTrend: Array<{ date: string; score: number; title: string; course: string; severity: string }>;
}

interface PortfolioData {
  submissions: Submission[];
  stats: PortfolioStats;
}

interface StudentListItem {
  userId: string;
  studentName: string;
  studentEmail: string | null;
  submissionCount: number;
  latestScore: number | null;
  avgScore: number;
  latestDate: string | null;
}

function getSeverityColor(severity: string) {
  switch (severity?.toLowerCase()) {
    case "low": return "text-green-500";
    case "moderate": return "text-yellow-500";
    case "high": return "text-orange-500";
    case "critical": return "text-red-500";
    default: return "text-muted-foreground";
  }
}

function getSeverityBg(severity: string) {
  switch (severity?.toLowerCase()) {
    case "low": return "bg-green-500";
    case "moderate": return "bg-yellow-500";
    case "high": return "bg-orange-500";
    case "critical": return "bg-red-500";
    default: return "bg-muted";
  }
}

function getScoreBadgeVariant(score: number): "default" | "secondary" | "destructive" | "outline" {
  if (score <= 30) return "secondary";
  if (score <= 60) return "default";
  return "destructive";
}

function getStatusBadgeVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "flagged": return "destructive";
    case "cleared": return "secondary";
    case "analyzed": return "outline";
    default: return "outline";
  }
}

function SummaryStatsRow({ stats }: { stats: PortfolioStats }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="summary-stats-row">
      <Card>
        <CardContent className="p-4">
          <p className="text-xs font-mono tracking-wider uppercase text-muted-foreground">Total Submissions</p>
          <p className="retro-heading text-3xl mt-1" data-testid="stat-total-submissions">{stats.totalSubmissions}</p>
          <p className="text-[10px] font-mono text-muted-foreground mt-1">All time submissions</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <p className="text-xs font-mono tracking-wider uppercase text-muted-foreground">Average AI Score</p>
          <p className="retro-heading text-3xl mt-1" data-testid="stat-avg-score">
            {stats.avgScore !== null ? `${Math.round(stats.avgScore)}%` : "N/A"}
          </p>
          {stats.avgScore !== null && <RetroStatusIndicator value={stats.avgScore} />}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <p className="text-xs font-mono tracking-wider uppercase text-muted-foreground">Improvement</p>
          <div className="flex items-center gap-2 mt-1">
            {stats.improvement !== null ? (
              <>
                {stats.improvement > 0 ? (
                  <ArrowDown className="w-5 h-5 text-green-500" />
                ) : stats.improvement < 0 ? (
                  <ArrowUp className="w-5 h-5 text-red-500" />
                ) : null}
                <p
                  className={`retro-heading text-3xl ${stats.improvement > 0 ? "text-green-500" : stats.improvement < 0 ? "text-red-500" : ""}`}
                  data-testid="stat-improvement"
                >
                  {stats.improvement > 0 ? `-${Math.abs(stats.improvement)}%` : stats.improvement < 0 ? `+${Math.abs(stats.improvement)}%` : "0%"}
                </p>
              </>
            ) : (
              <p className="retro-heading text-3xl" data-testid="stat-improvement">N/A</p>
            )}
          </div>
          <p className="text-[10px] font-mono text-muted-foreground mt-1">
            {stats.improvement !== null && stats.improvement > 0 ? "Score decreased (better)" : stats.improvement !== null && stats.improvement < 0 ? "Score increased (worse)" : "Not enough data"}
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <p className="text-xs font-mono tracking-wider uppercase text-muted-foreground">Flagged Rate</p>
          <p className="retro-heading text-3xl mt-1" data-testid="stat-flagged-rate">{Math.round(stats.flaggedRate)}%</p>
          <Progress value={stats.flaggedRate} className="mt-2 h-1.5" />
        </CardContent>
      </Card>
    </div>
  );
}

function ScoreTrendChart({ trend }: { trend: PortfolioStats["scoreTrend"] }) {
  if (trend.length === 0) return null;

  const width = 600;
  const height = 200;
  const padding = { top: 20, right: 20, bottom: 40, left: 40 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const xScale = (i: number) => padding.left + (trend.length === 1 ? chartW / 2 : (i / (trend.length - 1)) * chartW);
  const yScale = (score: number) => padding.top + chartH - (score / 100) * chartH;

  const pathD = trend
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xScale(i)} ${yScale(p.score)}`)
    .join(" ");

  return (
    <Card data-testid="score-trend-chart">
      <RetroTerminalHeader title="AI Score Trend" />
      <CardContent className="p-4">
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[400px]" style={{ maxHeight: 220 }}>
            {[0, 25, 50, 75, 100].map(v => (
              <g key={v}>
                <line
                  x1={padding.left}
                  y1={yScale(v)}
                  x2={width - padding.right}
                  y2={yScale(v)}
                  stroke="currentColor"
                  strokeOpacity={0.1}
                  strokeDasharray="4 4"
                />
                <text
                  x={padding.left - 8}
                  y={yScale(v) + 4}
                  textAnchor="end"
                  className="fill-muted-foreground"
                  style={{ fontSize: 10, fontFamily: "monospace" }}
                >
                  {v}
                </text>
              </g>
            ))}

            <path d={pathD} fill="none" stroke="hsl(var(--primary))" strokeWidth={2} />

            {trend.map((p, i) => {
              const color = p.severity === "critical" ? "#ef4444" : p.severity === "high" ? "#f97316" : p.severity === "moderate" ? "#eab308" : "#22c55e";
              return (
                <g key={i}>
                  <circle cx={xScale(i)} cy={yScale(p.score)} r={4} fill={color} stroke="hsl(var(--background))" strokeWidth={2} />
                  <title>{`${p.title} — ${p.score}% (${p.severity})\n${p.date}`}</title>
                </g>
              );
            })}

            {trend.map((p, i) => (
              <text
                key={i}
                x={xScale(i)}
                y={height - 8}
                textAnchor="middle"
                className="fill-muted-foreground"
                style={{ fontSize: 8, fontFamily: "monospace" }}
              >
                {new Date(p.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
              </text>
            ))}
          </svg>
        </div>
        <div className="flex items-center gap-4 mt-3 flex-wrap">
          {[
            { label: "Low", color: "bg-green-500" },
            { label: "Moderate", color: "bg-yellow-500" },
            { label: "High", color: "bg-orange-500" },
            { label: "Critical", color: "bg-red-500" },
          ].map(l => (
            <div key={l.label} className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${l.color}`} />
              <span className="text-[10px] font-mono text-muted-foreground">{l.label}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function SeverityDistribution({ counts }: { counts: PortfolioStats["severityCounts"] }) {
  const total = counts.low + counts.moderate + counts.high + counts.critical;
  if (total === 0) return null;

  const segments = [
    { key: "low", label: "Low", count: counts.low, color: "bg-green-500" },
    { key: "moderate", label: "Moderate", count: counts.moderate, color: "bg-yellow-500" },
    { key: "high", label: "High", count: counts.high, color: "bg-orange-500" },
    { key: "critical", label: "Critical", count: counts.critical, color: "bg-red-500" },
  ];

  return (
    <Card data-testid="severity-distribution">
      <RetroTerminalHeader title="Severity Distribution" />
      <CardContent className="p-4">
        <div className="h-6 flex rounded overflow-hidden">
          {segments.map(s => s.count > 0 && (
            <div
              key={s.key}
              className={`${s.color} transition-all`}
              style={{ width: `${(s.count / total) * 100}%` }}
              title={`${s.label}: ${s.count}`}
            />
          ))}
        </div>
        <div className="flex items-center gap-4 mt-3 flex-wrap">
          {segments.map(s => (
            <div key={s.key} className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${s.color}`} />
              <span className="text-[10px] font-mono text-muted-foreground">{s.label}: {s.count}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function DepartmentPerformance({ departments }: { departments: PortfolioStats["departmentAverages"] }) {
  if (departments.length === 0) return null;

  return (
    <Card data-testid="department-performance">
      <RetroTerminalHeader title="Department Performance" />
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left px-4 py-2 text-[10px] font-mono uppercase text-muted-foreground tracking-wider">Department</th>
                <th className="text-right px-4 py-2 text-[10px] font-mono uppercase text-muted-foreground tracking-wider">Avg Score</th>
                <th className="text-right px-4 py-2 text-[10px] font-mono uppercase text-muted-foreground tracking-wider">Count</th>
              </tr>
            </thead>
            <tbody>
              {departments.map(d => (
                <tr key={d.department} className="border-b border-border last:border-0">
                  <td className="px-4 py-2 text-xs font-mono">{d.department}</td>
                  <td className="px-4 py-2 text-xs font-mono text-right">
                    <span className={d.avgScore <= 30 ? "text-green-500" : d.avgScore <= 60 ? "text-yellow-500" : "text-red-500"}>
                      {Math.round(d.avgScore)}%
                    </span>
                  </td>
                  <td className="px-4 py-2 text-xs font-mono text-right text-muted-foreground">{d.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function SubmissionsTable({ submissions }: { submissions: Submission[] }) {
  const sorted = [...submissions].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <Card data-testid="submissions-table">
      <RetroTerminalHeader title={`Submissions (${submissions.length})`} />
      <CardContent className="p-0">
        {sorted.length > 0 ? (
          <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
            <table className="w-full">
              <thead className="sticky top-0 bg-muted z-10">
                <tr className="border-b border-border">
                  <th className="text-left px-4 py-2 text-[10px] font-mono uppercase text-muted-foreground tracking-wider">Date</th>
                  <th className="text-left px-4 py-2 text-[10px] font-mono uppercase text-muted-foreground tracking-wider">Assignment</th>
                  <th className="text-left px-4 py-2 text-[10px] font-mono uppercase text-muted-foreground tracking-wider">Course</th>
                  <th className="text-left px-4 py-2 text-[10px] font-mono uppercase text-muted-foreground tracking-wider">Department</th>
                  <th className="text-right px-4 py-2 text-[10px] font-mono uppercase text-muted-foreground tracking-wider">AI Score</th>
                  <th className="text-left px-4 py-2 text-[10px] font-mono uppercase text-muted-foreground tracking-wider">Severity</th>
                  <th className="text-left px-4 py-2 text-[10px] font-mono uppercase text-muted-foreground tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map(sub => (
                  <tr key={sub.id} className="border-b border-border last:border-0 hover:bg-muted/50" data-testid={`portfolio-submission-${sub.id}`}>
                    <td className="px-4 py-2 text-[10px] font-mono text-muted-foreground whitespace-nowrap">
                      {new Date(sub.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-2 text-xs font-mono truncate max-w-[200px]">{sub.assignmentTitle}</td>
                    <td className="px-4 py-2 text-xs font-mono text-muted-foreground">{sub.courseName}</td>
                    <td className="px-4 py-2 text-xs font-mono text-muted-foreground">{sub.department}</td>
                    <td className="px-4 py-2 text-right">
                      {sub.aiScore !== null && sub.aiScore !== undefined ? (
                        <Badge variant={getScoreBadgeVariant(sub.aiScore)} className="font-mono text-[10px]">
                          {sub.aiScore}%
                        </Badge>
                      ) : (
                        <span className="text-[10px] font-mono text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      {sub.severityLevel ? (
                        <span className={`text-[10px] font-mono uppercase ${getSeverityColor(sub.severityLevel)}`}>
                          {sub.severityLevel}
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <Badge variant={getStatusBadgeVariant(sub.status || "")} className="font-mono text-[10px]">
                        {sub.status?.toUpperCase()}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <Terminal className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-xs font-mono text-muted-foreground">No submissions yet</p>
            <Link href="/detect" className="text-xs font-mono text-primary hover:underline mt-2 inline-block">
              Submit your first document →
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PortfolioDashboard({ data }: { data: PortfolioData }) {
  const { submissions, stats } = data;

  if (stats.totalSubmissions === 0) {
    return (
      <div className="p-12 text-center">
        <Terminal className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
        <p className="retro-heading text-xl">No submissions yet</p>
        <p className="text-xs font-mono text-muted-foreground mt-2">Start by submitting a document for AI analysis</p>
        <Link href="/detect" className="text-xs font-mono text-primary hover:underline mt-3 inline-block" data-testid="link-to-detect">
          Go to AI Detection Engine →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SummaryStatsRow stats={stats} />

      <div className="grid lg:grid-cols-2 gap-4">
        <ScoreTrendChart trend={stats.scoreTrend} />
        <SeverityDistribution counts={stats.severityCounts} />
      </div>

      <DepartmentPerformance departments={stats.departmentAverages} />

      <SubmissionsTable submissions={submissions} />
    </div>
  );
}

function StudentsList({ students, onSelect }: { students: StudentListItem[]; onSelect: (userId: string) => void }) {
  const [search, setSearch] = useState("");

  const filtered = students.filter(s =>
    search === "" ||
    s.studentName.toLowerCase().includes(search.toLowerCase()) ||
    (s.studentEmail || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Card data-testid="students-list">
      <RetroTerminalHeader title={`Students (${students.length})`} />
      <CardContent className="p-4">
        <Input
          placeholder="Search students..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="font-mono text-xs mb-4"
          data-testid="input-search-students"
        />
        {filtered.length > 0 ? (
          <div className="divide-y divide-border max-h-[400px] overflow-y-auto">
            {filtered.map(s => (
              <div
                key={s.userId}
                className="py-3 flex items-center justify-between cursor-pointer hover:bg-muted/50 px-2 rounded-md transition-colors"
                onClick={() => onSelect(s.userId)}
                data-testid={`student-item-${s.userId}`}
              >
                <div>
                  <p className="text-xs font-mono font-bold">{s.studentName}</p>
                  <p className="text-[10px] font-mono text-muted-foreground">{s.studentEmail || "No email"}</p>
                </div>
                <div className="flex items-center gap-3">
                  {s.avgScore > 0 && (
                    <Badge variant={getScoreBadgeVariant(s.avgScore)} className="font-mono text-[10px]">
                      Avg: {Math.round(s.avgScore)}%
                    </Badge>
                  )}
                  <RetroTag label={`${s.submissionCount} submissions`} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs font-mono text-muted-foreground text-center py-4">No students found</p>
        )}
      </CardContent>
    </Card>
  );
}

function LoadingSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-64" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <Card key={i}><CardContent className="p-6"><Skeleton className="h-16 w-full" /></CardContent></Card>
        ))}
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card><CardContent className="p-6"><Skeleton className="h-48 w-full" /></CardContent></Card>
        <Card><CardContent className="p-6"><Skeleton className="h-48 w-full" /></CardContent></Card>
      </div>
      <Card><CardContent className="p-6"><Skeleton className="h-64 w-full" /></CardContent></Card>
    </div>
  );
}

export default function PortfolioPage() {
  const { user } = useAuth();
  const userRole = user?.role || "student";
  const isFacultyOrAdmin = userRole === "admin" || userRole === "faculty";
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");

  const { data: myPortfolio, isLoading: myLoading } = useQuery<PortfolioData>({
    queryKey: ["/api/portfolio/me"],
    enabled: !isFacultyOrAdmin,
  });

  const { data: students, isLoading: studentsLoading } = useQuery<StudentListItem[]>({
    queryKey: ["/api/portfolio/students"],
    enabled: isFacultyOrAdmin,
  });

  const { data: studentPortfolio, isLoading: studentPortfolioLoading } = useQuery<PortfolioData>({
    queryKey: ["/api/portfolio", selectedStudentId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/portfolio/${selectedStudentId}`);
      return res.json();
    },
    enabled: isFacultyOrAdmin && !!selectedStudentId,
  });

  if (!isFacultyOrAdmin && myLoading) return <LoadingSkeleton />;
  if (isFacultyOrAdmin && studentsLoading) return <LoadingSkeleton />;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="retro-heading text-3xl" data-testid="text-portfolio-title">Writing Portfolio</h2>
          <p className="text-xs font-mono text-muted-foreground mt-1">
            {isFacultyOrAdmin ? "Student writing progress tracking and analytics" : "Track your writing progress and AI detection scores"}
          </p>
        </div>
        <Badge variant="outline" className="font-mono text-[10px]" data-testid="badge-user-role">
          {userRole.toUpperCase()}
        </Badge>
      </div>

      {isFacultyOrAdmin && (
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            <span className="text-xs font-mono text-muted-foreground">Select Student:</span>
          </div>
          <Select value={selectedStudentId} onValueChange={setSelectedStudentId} data-testid="select-student">
            <SelectTrigger className="w-[280px]" data-testid="select-student-trigger">
              <SelectValue placeholder="All students" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All students</SelectItem>
              {students?.map(s => (
                <SelectItem key={s.userId} value={s.userId}>
                  {s.studentName} ({s.submissionCount} submissions)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {isFacultyOrAdmin && (!selectedStudentId || selectedStudentId === "__all__") && students && (
        <StudentsList students={students} onSelect={setSelectedStudentId} />
      )}

      {isFacultyOrAdmin && selectedStudentId && selectedStudentId !== "__all__" && (
        studentPortfolioLoading ? <LoadingSkeleton /> : studentPortfolio ? <PortfolioDashboard data={studentPortfolio} /> : (
          <div className="p-12 text-center">
            <Terminal className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-xs font-mono text-muted-foreground">No portfolio data available</p>
          </div>
        )
      )}

      {!isFacultyOrAdmin && myPortfolio && (
        <PortfolioDashboard data={myPortfolio} />
      )}

      {!isFacultyOrAdmin && !myLoading && !myPortfolio && (
        <div className="p-12 text-center">
          <Terminal className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <p className="retro-heading text-xl">No submissions yet</p>
          <p className="text-xs font-mono text-muted-foreground mt-2">Start by submitting a document for AI analysis</p>
          <Link href="/detect" className="text-xs font-mono text-primary hover:underline mt-3 inline-block" data-testid="link-to-detect-empty">
            Go to AI Detection Engine →
          </Link>
        </div>
      )}
    </div>
  );
}
