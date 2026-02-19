import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RetroTerminalHeader, RetroStatusIndicator } from "@/components/retro-decorations";
import { ScrollText, Search, Terminal, FileText } from "lucide-react";
import { useState } from "react";
import type { Submission } from "@shared/schema";

export default function SubmissionsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: submissions, isLoading } = useQuery<Submission[]>({
    queryKey: ["/api/submissions"],
  });

  const filtered = submissions?.filter(s => {
    const matchesSearch = search === "" ||
      s.studentName.toLowerCase().includes(search.toLowerCase()) ||
      s.assignmentTitle.toLowerCase().includes(search.toLowerCase()) ||
      s.courseName.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || s.status === statusFilter;
    return matchesSearch && matchesStatus;
  }) || [];

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        {[1,2,3].map(i => <Skeleton key={i} className="h-20 w-full" />)}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="retro-heading text-3xl" data-testid="text-submissions-title">Submissions Log</h2>
        <p className="text-xs font-mono text-muted-foreground mt-1">
          All analyzed documents and their integrity status
        </p>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by student, course, or assignment..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 font-mono text-xs"
            data-testid="input-search-submissions"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]" data-testid="select-status-filter">
            <SelectValue placeholder="Filter status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="analyzed">Analyzed</SelectItem>
            <SelectItem value="flagged">Flagged</SelectItem>
            <SelectItem value="reviewed">Reviewed</SelectItem>
            <SelectItem value="cleared">Cleared</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <RetroTerminalHeader title={`Submissions (${filtered.length})`} />
        <CardContent className="p-0">
          {filtered.length > 0 ? (
            <div className="divide-y divide-border">
              {filtered.map((sub) => (
                <div key={sub.id} className="p-4 hover-elevate" data-testid={`submission-row-${sub.id}`}>
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h4 className="text-sm font-mono font-bold">{sub.assignmentTitle}</h4>
                        <Badge
                          variant={
                            sub.status === "flagged" ? "destructive" :
                            sub.status === "reviewed" ? "default" :
                            sub.status === "cleared" ? "secondary" :
                            sub.status === "analyzed" ? "outline" :
                            "outline"
                          }
                          className="font-mono text-[10px]"
                        >
                          {sub.status?.toUpperCase()}
                        </Badge>
                        {sub.severityLevel && (
                          <Badge variant="outline" className="font-mono text-[10px]">
                            {sub.severityLevel?.toUpperCase()}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-[10px] font-mono text-muted-foreground flex-wrap">
                        <span>Student: {sub.studentName}</span>
                        <span>Course: {sub.courseName}</span>
                        <span>Dept: {sub.department}</span>
                        {sub.fileName && (
                          <span className="flex items-center gap-1">
                            <FileText className="w-3 h-3" />
                            {sub.fileName}
                          </span>
                        )}
                        <span>{new Date(sub.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {sub.aiScore !== null && sub.aiScore !== undefined ? (
                        <div>
                          <p className="retro-heading text-2xl">{sub.aiScore}%</p>
                          <p className="text-[10px] font-mono text-muted-foreground">AI Score</p>
                          <RetroStatusIndicator value={sub.aiScore} />
                        </div>
                      ) : (
                        <p className="text-xs font-mono text-muted-foreground">Awaiting</p>
                      )}
                    </div>
                  </div>
                  {sub.analysisReport && typeof sub.analysisReport === "object" && (sub.analysisReport as any).summary && (
                    <p className="text-[10px] font-mono text-muted-foreground mt-2 border-l-2 border-primary pl-2">
                      {(sub.analysisReport as any).summary?.substring(0, 150)}...
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center">
              <Terminal className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-xs font-mono text-muted-foreground">
                {search || statusFilter !== "all" ? "No matching submissions found" : "No submissions yet"}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
