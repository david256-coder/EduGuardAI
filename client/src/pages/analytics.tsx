import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { RetroTerminalHeader, RetroStatusIndicator } from "@/components/retro-decorations";
import { BarChart3, TrendingUp, Users, AlertTriangle, Terminal } from "lucide-react";
import type { Submission } from "@shared/schema";

export default function AnalyticsPage() {
  const { data: submissions, isLoading } = useQuery<Submission[]>({
    queryKey: ["/api/submissions"],
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-3 gap-4">
          {[1,2,3].map(i => <Skeleton key={i} className="h-32" />)}
        </div>
      </div>
    );
  }

  const total = submissions?.length || 0;
  const avgScore = total > 0
    ? Math.round((submissions!.reduce((a, s) => a + (s.aiScore || 0), 0) / total) * 10) / 10
    : 0;

  const deptBreakdown: Record<string, { count: number; avgScore: number; flagged: number }> = {};
  submissions?.forEach(s => {
    const dept = s.department || "General";
    if (!deptBreakdown[dept]) deptBreakdown[dept] = { count: 0, avgScore: 0, flagged: 0 };
    deptBreakdown[dept].count++;
    deptBreakdown[dept].avgScore += s.aiScore || 0;
    if (s.status === "flagged") deptBreakdown[dept].flagged++;
  });
  Object.values(deptBreakdown).forEach(d => {
    d.avgScore = Math.round((d.avgScore / d.count) * 10) / 10;
  });

  const statusCounts: Record<string, number> = {};
  submissions?.forEach(s => {
    statusCounts[s.status] = (statusCounts[s.status] || 0) + 1;
  });

  const severityCounts: Record<string, number> = {};
  submissions?.forEach(s => {
    if (s.severityLevel) {
      severityCounts[s.severityLevel] = (severityCounts[s.severityLevel] || 0) + 1;
    }
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="retro-heading text-3xl" data-testid="text-analytics-title">Institutional Analytics</h2>
        <p className="text-xs font-mono text-muted-foreground mt-1">
          High-level AI usage insights across departments
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <BarChart3 className="w-5 h-5 mx-auto text-primary mb-2" />
            <p className="retro-heading text-3xl">{total}</p>
            <p className="text-[10px] font-mono text-muted-foreground">Total Analyzed</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <TrendingUp className="w-5 h-5 mx-auto text-chart-2 mb-2" />
            <p className="retro-heading text-3xl">{avgScore}%</p>
            <p className="text-[10px] font-mono text-muted-foreground">Avg AI Score</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <AlertTriangle className="w-5 h-5 mx-auto text-yellow-500 mb-2" />
            <p className="retro-heading text-3xl">{statusCounts["flagged"] || 0}</p>
            <p className="text-[10px] font-mono text-muted-foreground">Flagged</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Users className="w-5 h-5 mx-auto text-chart-3 mb-2" />
            <p className="retro-heading text-3xl">{Object.keys(deptBreakdown).length}</p>
            <p className="text-[10px] font-mono text-muted-foreground">Departments</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <RetroTerminalHeader title="Department Breakdown" />
          <CardContent className="p-0">
            {Object.keys(deptBreakdown).length > 0 ? (
              <div className="divide-y divide-border">
                {Object.entries(deptBreakdown).sort((a,b) => b[1].count - a[1].count).map(([dept, data]) => (
                  <div key={dept} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-4 mb-1">
                      <span className="text-xs font-mono font-bold">{dept}</span>
                      <span className="text-[10px] font-mono text-muted-foreground">{data.count} submissions</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <RetroStatusIndicator value={data.avgScore} />
                      {data.flagged > 0 && (
                        <Badge variant="destructive" className="font-mono text-[10px]">
                          {data.flagged} flagged
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center">
                <Terminal className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
                <p className="text-xs font-mono text-muted-foreground">No department data available</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <RetroTerminalHeader title="Severity Distribution" />
          <CardContent className="p-0">
            {Object.keys(severityCounts).length > 0 ? (
              <div className="divide-y divide-border">
                {Object.entries(severityCounts).map(([severity, count]) => (
                  <div key={severity} className="px-4 py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${
                        severity === "critical" ? "bg-red-500" :
                        severity === "high" ? "bg-orange-500" :
                        severity === "moderate" ? "bg-yellow-500" :
                        "bg-green-500"
                      }`} />
                      <span className="text-xs font-mono capitalize">{severity}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            severity === "critical" ? "bg-red-500" :
                            severity === "high" ? "bg-orange-500" :
                            severity === "moderate" ? "bg-yellow-500" :
                            "bg-green-500"
                          }`}
                          style={{ width: `${(count / total) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono text-muted-foreground w-8 text-right">{count}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center">
                <Terminal className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
                <p className="text-xs font-mono text-muted-foreground">No severity data yet</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <RetroTerminalHeader title="Status Overview" />
        <CardContent className="p-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {["pending", "analyzed", "flagged", "reviewed", "cleared"].map(status => (
              <div key={status} className="text-center p-3 border border-border rounded-md">
                <p className="retro-heading text-2xl">{statusCounts[status] || 0}</p>
                <p className="text-[10px] font-mono text-muted-foreground uppercase">{status}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
