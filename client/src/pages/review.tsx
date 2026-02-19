import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { RetroTerminalHeader, RetroStatusIndicator, RetroTag } from "@/components/retro-decorations";
import { Users, Eye, CheckCircle, XCircle, AlertTriangle, Terminal } from "lucide-react";
import type { Submission } from "@shared/schema";

export default function ReviewPage() {
  const { toast } = useToast();
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewDecision, setReviewDecision] = useState("cleared");

  const { data: submissions, isLoading } = useQuery<Submission[]>({
    queryKey: ["/api/submissions"],
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ id, decision, notes }: { id: number; decision: string; notes: string }) => {
      const res = await apiRequest("PATCH", `/api/submissions/${id}/review`, {
        reviewDecision: decision,
        reviewNotes: notes,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/submissions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      setSelectedSubmission(null);
      setReviewNotes("");
      toast({ title: "Review Submitted", description: "Decision recorded in audit trail." });
    },
    onError: (error: Error) => {
      toast({ title: "Review Failed", description: error.message, variant: "destructive" });
    },
  });

  const flaggedSubmissions = submissions?.filter(s => s.status === "flagged" || s.status === "analyzed") || [];
  const reviewedSubmissions = submissions?.filter(s => s.status === "reviewed" || s.status === "cleared") || [];

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        {[1,2,3].map(i => <Skeleton key={i} className="h-24 w-full" />)}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="retro-heading text-3xl" data-testid="text-review-title">Faculty Review</h2>
        <p className="text-xs font-mono text-muted-foreground mt-1">
          Human-in-the-loop decision support for flagged submissions
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="retro-heading text-3xl text-yellow-500">{flaggedSubmissions.length}</p>
            <p className="text-xs font-mono text-muted-foreground">Pending Review</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="retro-heading text-3xl text-green-500">{reviewedSubmissions.length}</p>
            <p className="text-xs font-mono text-muted-foreground">Reviewed</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="retro-heading text-3xl text-primary">{submissions?.length || 0}</p>
            <p className="text-xs font-mono text-muted-foreground">Total</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <RetroTerminalHeader title="Awaiting Review" status={flaggedSubmissions.length > 0 ? "error" : "idle"} />
        <CardContent className="p-0">
          {flaggedSubmissions.length > 0 ? (
            <div className="divide-y divide-border">
              {flaggedSubmissions.map((sub) => (
                <div key={sub.id} className="p-4 flex items-center justify-between gap-4 flex-wrap" data-testid={`review-row-${sub.id}`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h4 className="text-sm font-mono font-bold">{sub.assignmentTitle}</h4>
                      <Badge variant="destructive" className="font-mono text-[10px]">
                        {sub.status?.toUpperCase()}
                      </Badge>
                      {sub.severityLevel && (
                        <RetroTag label={sub.severityLevel} variant={sub.severityLevel === "critical" ? "danger" : "warning"} />
                      )}
                    </div>
                    <p className="text-[10px] font-mono text-muted-foreground">
                      {sub.studentName} | {sub.courseName} | {sub.department} | {new Date(sub.createdAt).toLocaleDateString()}
                    </p>
                    {sub.aiScore !== null && sub.aiScore !== undefined && (
                      <div className="mt-1">
                        <RetroStatusIndicator value={sub.aiScore} />
                      </div>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelectedSubmission(sub);
                      setReviewNotes("");
                      setReviewDecision("cleared");
                    }}
                    data-testid={`button-review-${sub.id}`}
                  >
                    <Eye className="w-4 h-4 mr-2" />
                    Review
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center">
              <CheckCircle className="w-10 h-10 mx-auto text-green-500 mb-3" />
              <p className="text-xs font-mono text-muted-foreground">All submissions reviewed</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selectedSubmission} onOpenChange={() => setSelectedSubmission(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="retro-heading text-2xl">
              Review: {selectedSubmission?.assignmentTitle}
            </DialogTitle>
          </DialogHeader>
          {selectedSubmission && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-xs font-mono">
                <div><span className="text-muted-foreground">Student:</span> {selectedSubmission.studentName}</div>
                <div><span className="text-muted-foreground">Course:</span> {selectedSubmission.courseName}</div>
                <div><span className="text-muted-foreground">Department:</span> {selectedSubmission.department}</div>
                <div>
                  <span className="text-muted-foreground">AI Score:</span>{" "}
                  <span className="text-primary font-bold">{selectedSubmission.aiScore}%</span>
                </div>
              </div>

              {selectedSubmission.analysisReport && typeof selectedSubmission.analysisReport === "object" && (
                <Card>
                  <RetroTerminalHeader title="AI Analysis Report" />
                  <CardContent className="p-3 text-xs font-mono space-y-2">
                    <p><span className="text-primary">[SUMMARY]</span> {(selectedSubmission.analysisReport as any).summary}</p>
                    {(selectedSubmission.analysisReport as any).recommendation && (
                      <p><span className="text-primary">[RECOMMENDATION]</span> {(selectedSubmission.analysisReport as any).recommendation}</p>
                    )}
                  </CardContent>
                </Card>
              )}

              {selectedSubmission.flaggedSections && Array.isArray(selectedSubmission.flaggedSections) && (
                <Card>
                  <RetroTerminalHeader title="Flagged Sections" status="error" />
                  <CardContent className="p-3 space-y-2">
                    {(selectedSubmission.flaggedSections as any[]).map((s, i) => (
                      <div key={i} className="text-xs font-mono border-l-2 border-yellow-500 pl-2">
                        <p className="text-foreground">"{s.text?.substring(0, 150)}..."</p>
                        <p className="text-muted-foreground text-[10px] mt-0.5">{s.reason}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-mono mb-1 block">Decision</label>
                  <Select value={reviewDecision} onValueChange={setReviewDecision}>
                    <SelectTrigger data-testid="select-review-decision">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cleared">Cleared - No Violation</SelectItem>
                      <SelectItem value="warning">Warning Issued</SelectItem>
                      <SelectItem value="violation">Violation Confirmed</SelectItem>
                      <SelectItem value="escalated">Escalated to Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-mono mb-1 block">Review Notes</label>
                  <Textarea
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Faculty comments and decision rationale..."
                    className="font-mono text-xs resize-none min-h-[100px]"
                    data-testid="textarea-review-notes"
                  />
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setSelectedSubmission(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedSubmission) {
                  reviewMutation.mutate({
                    id: selectedSubmission.id,
                    decision: reviewDecision,
                    notes: reviewNotes,
                  });
                }
              }}
              disabled={reviewMutation.isPending}
              data-testid="button-submit-review"
            >
              {reviewMutation.isPending ? "Submitting..." : "Submit Review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
