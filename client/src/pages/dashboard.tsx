import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FileSearch, Shield, AlertTriangle, CheckCircle, Clock, BarChart3, Terminal, UserCog, Users } from "lucide-react";
import { RetroStatusIndicator, RetroTerminalHeader } from "@/components/retro-decorations";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";
import type { Submission, AuditLog } from "@shared/schema";
import type { User } from "@shared/models/auth";

function StatCard({ title, value, icon: Icon, trend }: { title: string; value: string | number; icon: any; trend?: string }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-xs font-mono tracking-wider uppercase text-muted-foreground">{title}</CardTitle>
        <Icon className="w-4 h-4 text-primary" />
      </CardHeader>
      <CardContent>
        <p className="retro-heading text-3xl">{value}</p>
        {trend && <p className="text-[10px] font-mono text-muted-foreground mt-1">{trend}</p>}
      </CardContent>
    </Card>
  );
}

function SubmissionsList({ submissions }: { submissions: Submission[] }) {
  return submissions.length > 0 ? (
    <div className="divide-y divide-border">
      {submissions.slice(0, 6).map((sub) => (
        <div key={sub.id} className="px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <p className="text-xs font-mono truncate" data-testid={`text-submission-title-${sub.id}`}>
              {sub.assignmentTitle}
            </p>
            <p className="text-[10px] text-muted-foreground font-mono">
              {sub.studentName} / {sub.courseName}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {sub.aiScore !== null && sub.aiScore !== undefined && (
              <RetroStatusIndicator value={sub.aiScore} />
            )}
            <Badge
              variant={
                sub.status === "flagged" ? "destructive" :
                sub.status === "reviewed" ? "default" :
                sub.status === "cleared" ? "secondary" :
                "outline"
              }
              className="font-mono text-[10px]"
              data-testid={`badge-status-${sub.id}`}
            >
              {sub.status?.toUpperCase()}
            </Badge>
          </div>
        </div>
      ))}
    </div>
  ) : (
    <div className="p-8 text-center">
      <Terminal className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
      <p className="text-xs font-mono text-muted-foreground">No submissions yet</p>
      <p className="text-[10px] font-mono text-muted-foreground mt-1">Submit a document to begin analysis</p>
    </div>
  );
}

function AdminDashboard({ submissions, recentLogs, users }: { submissions: Submission[]; recentLogs?: AuditLog[]; users?: User[] }) {
  const totalSubmissions = submissions.length;
  const flagged = submissions.filter(s => s.status === "flagged").length;
  const reviewed = submissions.filter(s => s.status === "reviewed" || s.status === "cleared").length;
  const avgScore = totalSubmissions > 0
    ? Math.round((submissions.reduce((acc, s) => acc + (s.aiScore || 0), 0) / totalSubmissions) * 10) / 10
    : 0;

  const totalUsers = users?.length || 0;
  const adminCount = users?.filter(u => u.role === "admin").length || 0;
  const facultyCount = users?.filter(u => u.role === "faculty").length || 0;
  const studentCount = users?.filter(u => u.role === "student").length || 0;

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Submissions" value={totalSubmissions} icon={FileSearch} trend={`${submissions.filter(s => s.status === "pending").length} awaiting analysis`} />
        <StatCard title="Flagged" value={flagged} icon={AlertTriangle} trend="Requires review" />
        <StatCard title="Reviewed" value={reviewed} icon={CheckCircle} trend="Faculty reviewed" />
        <StatCard title="Avg AI Score" value={`${avgScore}%`} icon={BarChart3} trend="Across all submissions" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Total Users" value={totalUsers} icon={Users} trend={`${adminCount} admin, ${facultyCount} faculty, ${studentCount} student`} />
        <StatCard title="Faculty" value={facultyCount} icon={Shield} trend="Active reviewers" />
        <StatCard title="Students" value={studentCount} icon={UserCog} trend="Self-check users" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <RetroTerminalHeader title="Recent Submissions" />
          <CardContent className="p-0">
            <SubmissionsList submissions={submissions} />
          </CardContent>
        </Card>

        <Card>
          <RetroTerminalHeader title="Audit Trail" status="active" />
          <CardContent className="p-0">
            {recentLogs && recentLogs.length > 0 ? (
              <div className="divide-y divide-border">
                {recentLogs.slice(0, 6).map((log) => (
                  <div key={log.id} className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-primary font-mono text-[10px]">[{log.action.toUpperCase()}]</span>
                      <span className="text-xs font-mono">{log.entityType}</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                      {new Date(log.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center">
                <Clock className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
                <p className="text-xs font-mono text-muted-foreground">No audit entries yet</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <RetroTerminalHeader title="System Status" status="active" />
        <CardContent className="p-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "AI Engine", status: "Online" },
              { label: "Policy Engine", status: "Active" },
              { label: "Webhook Service", status: "Connected" },
              { label: "Database", status: "Healthy" },
            ].map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-green-500 rounded-full retro-pulse" />
                <div>
                  <p className="text-xs font-mono">{s.label}</p>
                  <p className="text-[10px] text-muted-foreground font-mono">{s.status}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </>
  );
}

function FacultyDashboard({ submissions, recentLogs }: { submissions: Submission[]; recentLogs?: AuditLog[] }) {
  const totalSubmissions = submissions.length;
  const flagged = submissions.filter(s => s.status === "flagged").length;
  const reviewed = submissions.filter(s => s.status === "reviewed" || s.status === "cleared").length;
  const pending = submissions.filter(s => s.status === "pending").length;
  const avgScore = totalSubmissions > 0
    ? Math.round((submissions.reduce((acc, s) => acc + (s.aiScore || 0), 0) / totalSubmissions) * 10) / 10
    : 0;

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Submissions" value={totalSubmissions} icon={FileSearch} trend={`${pending} awaiting analysis`} />
        <StatCard title="Flagged" value={flagged} icon={AlertTriangle} trend="Requires review" />
        <StatCard title="Reviewed" value={reviewed} icon={CheckCircle} trend="Faculty reviewed" />
        <StatCard title="Avg AI Score" value={`${avgScore}%`} icon={BarChart3} trend="Across all submissions" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <RetroTerminalHeader title="Recent Submissions" />
          <CardContent className="p-0">
            <SubmissionsList submissions={submissions} />
          </CardContent>
        </Card>

        <Card>
          <RetroTerminalHeader title="Audit Trail" status="active" />
          <CardContent className="p-0">
            {recentLogs && recentLogs.length > 0 ? (
              <div className="divide-y divide-border">
                {recentLogs.slice(0, 6).map((log) => (
                  <div key={log.id} className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-primary font-mono text-[10px]">[{log.action.toUpperCase()}]</span>
                      <span className="text-xs font-mono">{log.entityType}</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                      {new Date(log.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center">
                <Clock className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
                <p className="text-xs font-mono text-muted-foreground">No audit entries yet</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <Button asChild variant="outline" data-testid="link-detect-quick">
          <Link href="/detect">
            <FileSearch className="w-4 h-4 mr-2" />
            New Detection
          </Link>
        </Button>
        <Button asChild variant="outline" data-testid="link-review-quick">
          <Link href="/review">
            <Users className="w-4 h-4 mr-2" />
            Review Queue
          </Link>
        </Button>
      </div>
    </>
  );
}

function StudentDashboard({ submissions }: { submissions: Submission[] }) {
  const totalSubmissions = submissions.length;
  const analyzed = submissions.filter(s => s.aiScore !== null).length;
  const avgScore = analyzed > 0
    ? Math.round((submissions.filter(s => s.aiScore !== null).reduce((acc, s) => acc + (s.aiScore || 0), 0) / analyzed) * 10) / 10
    : 0;
  const cleared = submissions.filter(s => s.status === "cleared").length;

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="My Submissions" value={totalSubmissions} icon={FileSearch} trend="Total self-checks" />
        <StatCard title="Analyzed" value={analyzed} icon={CheckCircle} trend="AI analysis complete" />
        <StatCard title="Avg AI Score" value={analyzed > 0 ? `${avgScore}%` : "N/A"} icon={BarChart3} trend="Across your submissions" />
        <StatCard title="Cleared" value={cleared} icon={Shield} trend="Passed review" />
      </div>

      <Card>
        <RetroTerminalHeader title="My Recent Submissions" />
        <CardContent className="p-0">
          <SubmissionsList submissions={submissions} />
        </CardContent>
      </Card>

      <div className="flex items-center gap-3 flex-wrap">
        <Button asChild data-testid="link-detect-student">
          <Link href="/detect">
            <FileSearch className="w-4 h-4 mr-2" />
            New Self-Check
          </Link>
        </Button>
        <Button asChild variant="outline" data-testid="link-submissions-student">
          <Link href="/submissions">
            My Submissions
          </Link>
        </Button>
      </div>

      <Card>
        <RetroTerminalHeader title="How It Works" />
        <CardContent className="p-4">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-md bg-primary/10 dark:bg-primary/20 flex items-center justify-center flex-shrink-0">
                <span className="text-[10px] font-mono text-primary font-bold">1</span>
              </div>
              <div>
                <p className="text-xs font-mono font-bold">Submit Your Work</p>
                <p className="text-[10px] text-muted-foreground font-mono">
                  Paste text or upload a document (PDF, DOCX, TXT)
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-md bg-primary/10 dark:bg-primary/20 flex items-center justify-center flex-shrink-0">
                <span className="text-[10px] font-mono text-primary font-bold">2</span>
              </div>
              <div>
                <p className="text-xs font-mono font-bold">AI Analysis</p>
                <p className="text-[10px] text-muted-foreground font-mono">
                  Our AI engine analyzes your submission for AI-generated content
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-md bg-primary/10 dark:bg-primary/20 flex items-center justify-center flex-shrink-0">
                <span className="text-[10px] font-mono text-primary font-bold">3</span>
              </div>
              <div>
                <p className="text-xs font-mono font-bold">Review Results</p>
                <p className="text-[10px] text-muted-foreground font-mono">
                  View your AI score, flagged sections, and detailed report
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const userRole = user?.role || "student";

  const { data: submissions, isLoading: subLoading } = useQuery<Submission[]>({
    queryKey: ["/api/submissions"],
  });

  const { data: recentLogs } = useQuery<AuditLog[]>({
    queryKey: ["/api/audit-logs"],
    enabled: userRole !== "student",
  });

  const { data: users } = useQuery<User[]>({
    queryKey: ["/api/users"],
    enabled: userRole === "admin",
  });

  const dashboardTitles: Record<string, { title: string; subtitle: string }> = {
    admin: { title: "Admin Command Center", subtitle: "Full system overview and management" },
    faculty: { title: "Faculty Dashboard", subtitle: "Review submissions and manage policies" },
    student: { title: "Student Portal", subtitle: "Self-check your submissions before turning in" },
  };

  const { title, subtitle } = dashboardTitles[userRole] || dashboardTitles.student;

  if (subLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i}><CardContent className="p-6"><Skeleton className="h-12 w-24" /></CardContent></Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="retro-heading text-3xl" data-testid="text-dashboard-title">{title}</h2>
          <p className="text-xs font-mono text-muted-foreground mt-1">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-[10px]" data-testid="badge-user-role-dashboard">
            {userRole.toUpperCase()}
          </Badge>
          <Badge variant="outline" className="font-mono text-[10px]" data-testid="badge-system-status">
            SYS::ACTIVE
          </Badge>
        </div>
      </div>

      {userRole === "admin" && (
        <AdminDashboard submissions={submissions || []} recentLogs={recentLogs} users={users} />
      )}
      {userRole === "faculty" && (
        <FacultyDashboard submissions={submissions || []} recentLogs={recentLogs} />
      )}
      {userRole === "student" && (
        <StudentDashboard submissions={submissions || []} />
      )}
    </div>
  );
}
