import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { RetroTerminalHeader, RetroTag } from "@/components/retro-decorations";
import { Shield, Plus, Trash2, Terminal, Power } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import type { Policy } from "@shared/schema";

const policySchema = z.object({
  name: z.string().min(1, "Policy name required"),
  description: z.string().optional(),
  department: z.string().min(1, "Department required"),
  allowedUseCase: z.string().min(1, "Allowed use case required"),
  maxAiScore: z.number().min(0).max(100),
});

export default function PoliciesPage() {
  const { toast } = useToast();
  const [showCreate, setShowCreate] = useState(false);

  const { data: policies, isLoading } = useQuery<Policy[]>({
    queryKey: ["/api/policies"],
  });

  const form = useForm({
    resolver: zodResolver(policySchema),
    defaultValues: {
      name: "",
      description: "",
      department: "All",
      allowedUseCase: "Brainstorming and research only",
      maxAiScore: 30,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: z.infer<typeof policySchema>) => {
      const res = await apiRequest("POST", "/api/policies", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/policies"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      setShowCreate(false);
      form.reset();
      toast({ title: "Policy Created", description: "New academic policy is now active." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const res = await apiRequest("PATCH", `/api/policies/${id}`, { isActive });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/policies"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/policies/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/policies"] });
      toast({ title: "Policy Deleted" });
    },
  });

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
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="retro-heading text-3xl" data-testid="text-policies-title">Policy Engine</h2>
          <p className="text-xs font-mono text-muted-foreground mt-1">
            Define and enforce AI usage policies across departments
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)} data-testid="button-create-policy">
          <Plus className="w-4 h-4 mr-2" />
          New Policy
        </Button>
      </div>

      <Card>
        <RetroTerminalHeader title={`Active Policies (${policies?.filter(p => p.isActive).length || 0})`} />
        <CardContent className="p-0">
          {policies && policies.length > 0 ? (
            <div className="divide-y divide-border">
              {policies.map((policy) => (
                <div key={policy.id} className="p-4" data-testid={`policy-row-${policy.id}`}>
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h4 className="text-sm font-mono font-bold">{policy.name}</h4>
                        <Badge variant={policy.isActive ? "default" : "secondary"} className="font-mono text-[10px]">
                          {policy.isActive ? "ACTIVE" : "DISABLED"}
                        </Badge>
                        <RetroTag label={policy.department || "All"} />
                      </div>
                      <p className="text-[10px] font-mono text-muted-foreground mb-2">{policy.description}</p>
                      <div className="flex items-center gap-4 text-[10px] font-mono text-muted-foreground flex-wrap">
                        <span>Allowed: {policy.allowedUseCase}</span>
                        <span>Max AI Score: {policy.maxAiScore}%</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={policy.isActive || false}
                        onCheckedChange={(checked) => toggleMutation.mutate({ id: policy.id, isActive: checked })}
                        data-testid={`switch-policy-${policy.id}`}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteMutation.mutate(policy.id)}
                        data-testid={`button-delete-policy-${policy.id}`}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center">
              <Shield className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-xs font-mono text-muted-foreground">No policies defined yet</p>
              <p className="text-[10px] font-mono text-muted-foreground mt-1">Create a policy to start governing AI usage</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="retro-heading text-2xl">Create Policy</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((data) => createMutation.mutate(data))} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-mono">Policy Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="No AI for Final Submissions" data-testid="input-policy-name" />
                    </FormControl>
                    <FormMessage className="text-[10px]" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-mono">Description</FormLabel>
                    <FormControl>
                      <Textarea {...field} placeholder="Policy details..." className="font-mono text-xs resize-none" data-testid="input-policy-description" />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="department"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-mono">Department</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-policy-department">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="All">All Departments</SelectItem>
                        <SelectItem value="Computer Science">Computer Science</SelectItem>
                        <SelectItem value="Engineering">Engineering</SelectItem>
                        <SelectItem value="Mathematics">Mathematics</SelectItem>
                        <SelectItem value="Physics">Physics</SelectItem>
                        <SelectItem value="Humanities">Humanities</SelectItem>
                        <SelectItem value="Business">Business</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="allowedUseCase"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-mono">Allowed AI Use</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-allowed-use">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="No AI usage allowed">No AI usage allowed</SelectItem>
                        <SelectItem value="Brainstorming and research only">Brainstorming and research only</SelectItem>
                        <SelectItem value="Grammar and editing only">Grammar and editing only</SelectItem>
                        <SelectItem value="AI-assisted with disclosure">AI-assisted with disclosure</SelectItem>
                        <SelectItem value="Full AI usage with attribution">Full AI usage with attribution</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="maxAiScore"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-mono">
                      Max AI Score Threshold: {field.value}%
                    </FormLabel>
                    <FormControl>
                      <Slider
                        value={[field.value]}
                        onValueChange={(v) => field.onChange(v[0])}
                        min={0}
                        max={100}
                        step={5}
                        data-testid="slider-max-ai-score"
                      />
                    </FormControl>
                    <p className="text-[10px] text-muted-foreground font-mono">
                      Submissions exceeding this threshold will be flagged
                    </p>
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="submit" disabled={createMutation.isPending} data-testid="button-save-policy">
                  {createMutation.isPending ? "Saving..." : "Create Policy"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
