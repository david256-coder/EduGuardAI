import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { RetroTerminalHeader } from "@/components/retro-decorations";
import { Webhook, Plus, Trash2, Zap, Terminal, ExternalLink, Mail, Bell } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import type { WebhookConfig, EmailNotificationConfig } from "@shared/schema";

const webhookSchema = z.object({
  name: z.string().min(1, "Name required"),
  webhookUrl: z.string().url("Valid URL required"),
  triggerEvent: z.string().min(1, "Event required"),
});

const emailConfigSchema = z.object({
  recipientEmail: z.string().email("Valid email required"),
  recipientName: z.string().optional(),
  eventType: z.string().min(1, "Event required"),
});

export default function AutomationsPage() {
  const { toast } = useToast();
  const [showCreate, setShowCreate] = useState(false);
  const [showCreateEmail, setShowCreateEmail] = useState(false);

  const { data: webhooks, isLoading } = useQuery<WebhookConfig[]>({
    queryKey: ["/api/webhooks"],
  });

  const { data: emailConfigs, isLoading: isLoadingEmails } = useQuery<EmailNotificationConfig[]>({
    queryKey: ["/api/email-configs"],
  });

  const { data: emailStatus } = useQuery<{ configured: boolean }>({
    queryKey: ["/api/email-status"],
  });

  const form = useForm({
    resolver: zodResolver(webhookSchema),
    defaultValues: {
      name: "",
      webhookUrl: "",
      triggerEvent: "submission_flagged",
    },
  });

  const emailForm = useForm({
    resolver: zodResolver(emailConfigSchema),
    defaultValues: {
      recipientEmail: "",
      recipientName: "",
      eventType: "submission_flagged",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: z.infer<typeof webhookSchema>) => {
      const res = await apiRequest("POST", "/api/webhooks", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/webhooks"] });
      setShowCreate(false);
      form.reset();
      toast({ title: "Webhook Created", description: "Automation is now active." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const res = await apiRequest("PATCH", `/api/webhooks/${id}`, { isActive });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/webhooks"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/webhooks/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/webhooks"] });
      toast({ title: "Webhook Deleted" });
    },
  });

  const testMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("POST", `/api/webhooks/${id}/test`);
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Test Sent", description: `Status: ${data.status}` });
    },
    onError: (error: Error) => {
      toast({ title: "Test Failed", description: error.message, variant: "destructive" });
    },
  });

  const createEmailMutation = useMutation({
    mutationFn: async (data: z.infer<typeof emailConfigSchema>) => {
      const res = await apiRequest("POST", "/api/email-configs", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-configs"] });
      setShowCreateEmail(false);
      emailForm.reset();
      toast({ title: "Email Alert Created", description: "Notification is now active." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const toggleEmailMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const res = await apiRequest("PATCH", `/api/email-configs/${id}`, { isActive });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-configs"] });
    },
  });

  const deleteEmailMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/email-configs/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-configs"] });
      toast({ title: "Email Alert Deleted" });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        {[1,2].map(i => <Skeleton key={i} className="h-20 w-full" />)}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="retro-heading text-3xl" data-testid="text-automations-title">Automations</h2>
          <p className="text-xs font-mono text-muted-foreground mt-1">
            Connect to make.com for workflow automation and alerts
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)} data-testid="button-create-webhook">
          <Plus className="w-4 h-4 mr-2" />
          New Webhook
        </Button>
      </div>

      <Card>
        <RetroTerminalHeader title="How it works" status="idle" />
        <CardContent className="p-5 space-y-3">
          <p className="text-xs font-mono text-muted-foreground leading-relaxed">
            EduGuard AI integrates with make.com (formerly Integromat) for workflow automation.
            Create a webhook scenario in make.com and paste the webhook URL here.
          </p>
          <div className="grid md:grid-cols-3 gap-3">
            {[
              { step: "1", title: "Create Scenario", desc: "Set up a new scenario in make.com with a webhook trigger" },
              { step: "2", title: "Add Webhook URL", desc: "Copy the webhook URL and add it here with your trigger event" },
              { step: "3", title: "Automate", desc: "EduGuard will send data to make.com when events occur" },
            ].map((s, i) => (
              <div key={i} className="p-3 border border-border rounded-md">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-5 h-5 bg-primary text-primary-foreground flex items-center justify-center rounded-md text-[10px] font-mono font-bold">{s.step}</span>
                  <span className="text-xs font-mono font-bold">{s.title}</span>
                </div>
                <p className="text-[10px] font-mono text-muted-foreground">{s.desc}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <RetroTerminalHeader title={`Webhooks (${webhooks?.length || 0})`} />
        <CardContent className="p-0">
          {webhooks && webhooks.length > 0 ? (
            <div className="divide-y divide-border">
              {webhooks.map((wh) => (
                <div key={wh.id} className="p-4" data-testid={`webhook-row-${wh.id}`}>
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <Zap className="w-3.5 h-3.5 text-primary" />
                        <h4 className="text-sm font-mono font-bold">{wh.name}</h4>
                        <Badge variant={wh.isActive ? "default" : "secondary"} className="font-mono text-[10px]">
                          {wh.isActive ? "ACTIVE" : "DISABLED"}
                        </Badge>
                      </div>
                      <p className="text-[10px] font-mono text-muted-foreground truncate max-w-md">
                        URL: {wh.webhookUrl}
                      </p>
                      <p className="text-[10px] font-mono text-muted-foreground mt-0.5">
                        Trigger: {wh.triggerEvent.replace(/_/g, " ")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => testMutation.mutate(wh.id)}
                        disabled={testMutation.isPending}
                        data-testid={`button-test-webhook-${wh.id}`}
                      >
                        Test
                      </Button>
                      <Switch
                        checked={wh.isActive || false}
                        onCheckedChange={(checked) => toggleMutation.mutate({ id: wh.id, isActive: checked })}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteMutation.mutate(wh.id)}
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
              <Webhook className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-xs font-mono text-muted-foreground">No webhooks configured</p>
              <p className="text-[10px] font-mono text-muted-foreground mt-1">Connect to make.com to automate workflows</p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Mail className="w-5 h-5 text-primary" />
          <h3 className="retro-heading text-xl">Email Notifications</h3>
        </div>
        <Button onClick={() => setShowCreateEmail(true)} data-testid="button-create-email-alert">
          <Plus className="w-4 h-4 mr-2" />
          New Email Alert
        </Button>
      </div>

      {emailStatus && !emailStatus.configured && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Bell className="w-4 h-4 text-yellow-500 mt-0.5 shrink-0" />
              <p className="text-xs font-mono text-muted-foreground leading-relaxed">
                SendGrid is not configured. Emails will be queued but not sent until a SendGrid API key is added. Contact your administrator to set up the SENDGRID_API_KEY environment variable.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <RetroTerminalHeader title={`Email Alerts (${emailConfigs?.length || 0})`} />
        <CardContent className="p-0">
          {isLoadingEmails ? (
            <div className="p-4 space-y-3">
              {[1,2].map(i => <Skeleton key={i} className="h-14 w-full" />)}
            </div>
          ) : emailConfigs && emailConfigs.length > 0 ? (
            <div className="divide-y divide-border">
              {emailConfigs.map((ec) => (
                <div key={ec.id} className="p-4" data-testid={`email-config-row-${ec.id}`}>
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <Mail className="w-3.5 h-3.5 text-primary" />
                        <h4 className="text-sm font-mono font-bold">{ec.recipientEmail}</h4>
                        <Badge variant={ec.isActive ? "default" : "secondary"} className="font-mono text-[10px]">
                          {ec.isActive ? "ACTIVE" : "DISABLED"}
                        </Badge>
                      </div>
                      {ec.recipientName && (
                        <p className="text-[10px] font-mono text-muted-foreground">
                          Name: {ec.recipientName}
                        </p>
                      )}
                      <p className="text-[10px] font-mono text-muted-foreground mt-0.5">
                        Event: {ec.eventType.replace(/_/g, " ")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={ec.isActive || false}
                        onCheckedChange={(checked) => toggleEmailMutation.mutate({ id: ec.id, isActive: checked })}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteEmailMutation.mutate(ec.id)}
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
              <Mail className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-xs font-mono text-muted-foreground">No email alerts configured</p>
              <p className="text-[10px] font-mono text-muted-foreground mt-1">Set up email notifications for important events</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="retro-heading text-2xl">Add Webhook</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((data) => createMutation.mutate(data))} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-mono">Webhook Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Flag Alert Notification" data-testid="input-webhook-name" />
                    </FormControl>
                    <FormMessage className="text-[10px]" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="webhookUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-mono">Webhook URL (make.com)</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="https://hook.us1.make.com/..." data-testid="input-webhook-url" />
                    </FormControl>
                    <FormMessage className="text-[10px]" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="triggerEvent"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-mono">Trigger Event</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-trigger-event">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="submission_flagged">Submission Flagged</SelectItem>
                        <SelectItem value="submission_analyzed">Submission Analyzed</SelectItem>
                        <SelectItem value="review_completed">Review Completed</SelectItem>
                        <SelectItem value="policy_violated">Policy Violated</SelectItem>
                        <SelectItem value="high_severity_detected">High Severity Detected</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="submit" disabled={createMutation.isPending} data-testid="button-save-webhook">
                  {createMutation.isPending ? "Saving..." : "Create Webhook"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={showCreateEmail} onOpenChange={setShowCreateEmail}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="retro-heading text-2xl">Add Email Alert</DialogTitle>
          </DialogHeader>
          <Form {...emailForm}>
            <form onSubmit={emailForm.handleSubmit((data) => createEmailMutation.mutate(data))} className="space-y-4">
              <FormField
                control={emailForm.control}
                name="recipientEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-mono">Recipient Email</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" placeholder="admin@university.edu" data-testid="input-recipient-email" />
                    </FormControl>
                    <FormMessage className="text-[10px]" />
                  </FormItem>
                )}
              />
              <FormField
                control={emailForm.control}
                name="recipientName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-mono">Recipient Name (optional)</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Dr. Smith" data-testid="input-recipient-name" />
                    </FormControl>
                    <FormMessage className="text-[10px]" />
                  </FormItem>
                )}
              />
              <FormField
                control={emailForm.control}
                name="eventType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-mono">Event Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-email-event">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="submission_flagged">Submission Flagged</SelectItem>
                        <SelectItem value="review_completed">Review Completed</SelectItem>
                        <SelectItem value="high_severity_detected">High Severity Detected</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="submit" disabled={createEmailMutation.isPending} data-testid="button-save-email-config">
                  {createEmailMutation.isPending ? "Saving..." : "Create Email Alert"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
