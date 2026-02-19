import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { RetroTerminalHeader } from "@/components/retro-decorations";
import { Shield, Users, UserCog, Terminal } from "lucide-react";
import type { User } from "@shared/models/auth";
import { useAuth } from "@/hooks/use-auth";

const roleLabels: Record<string, string> = {
  admin: "ADMIN",
  faculty: "FACULTY",
  student: "STUDENT",
};

const roleBadgeVariant: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  admin: "destructive",
  faculty: "default",
  student: "secondary",
};

export default function UsersPage() {
  const { toast } = useToast();
  const { user: currentUser } = useAuth();

  const { data: users, isLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      const res = await apiRequest("PATCH", `/api/users/${userId}/role`, { role });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({ title: "Role updated", description: "User role has been changed successfully." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update role.", variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <Card key={i}><CardContent className="p-4"><Skeleton className="h-12 w-full" /></CardContent></Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="retro-heading text-3xl" data-testid="text-users-title">User Management</h2>
          <p className="text-xs font-mono text-muted-foreground mt-1">
            Manage user roles and permissions
          </p>
        </div>
        <Badge variant="outline" className="font-mono text-[10px]" data-testid="badge-user-count">
          {users?.length || 0} USERS
        </Badge>
      </div>

      <Card>
        <RetroTerminalHeader title="System Users" status="active" />
        <CardContent className="p-0">
          {users && users.length > 0 ? (
            <div className="divide-y divide-border">
              {users.map((user) => (
                <div key={user.id} className="px-4 py-3 flex items-center justify-between gap-3 flex-wrap" data-testid={`row-user-${user.id}`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="w-8 h-8">
                      <AvatarImage src={user.profileImageUrl || ""} />
                      <AvatarFallback className="text-[10px] font-mono bg-primary text-primary-foreground">
                        {(user.firstName?.[0] || "") + (user.lastName?.[0] || "")}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-xs font-mono truncate" data-testid={`text-user-name-${user.id}`}>
                        {user.firstName} {user.lastName}
                      </p>
                      <p className="text-[10px] text-muted-foreground font-mono truncate">
                        {user.email || "No email"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge
                      variant={roleBadgeVariant[user.role] || "outline"}
                      className="font-mono text-[10px]"
                      data-testid={`badge-role-${user.id}`}
                    >
                      {roleLabels[user.role] || user.role.toUpperCase()}
                    </Badge>
                    {currentUser?.id !== user.id ? (
                      <Select
                        value={user.role}
                        onValueChange={(role) => updateRoleMutation.mutate({ userId: user.id, role })}
                        disabled={updateRoleMutation.isPending}
                      >
                        <SelectTrigger className="w-[120px] font-mono text-[10px]" data-testid={`select-role-${user.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="faculty">Faculty</SelectItem>
                          <SelectItem value="student">Student</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="text-[10px] font-mono text-muted-foreground">(you)</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center">
              <Terminal className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
              <p className="text-xs font-mono text-muted-foreground">No users found</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <RetroTerminalHeader title="Role Permissions" />
        <CardContent className="p-4">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <Shield className="w-4 h-4 text-red-500 mt-0.5" />
              <div>
                <p className="text-xs font-mono font-bold">Admin</p>
                <p className="text-[10px] text-muted-foreground font-mono">
                  Full access: manage users, policies, analytics, automations, all submissions, system configuration
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Users className="w-4 h-4 text-primary mt-0.5" />
              <div>
                <p className="text-xs font-mono font-bold">Faculty</p>
                <p className="text-[10px] text-muted-foreground font-mono">
                  Submit and detect AI content, review flagged submissions, manage policies, view analytics
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <UserCog className="w-4 h-4 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-xs font-mono font-bold">Student</p>
                <p className="text-[10px] text-muted-foreground font-mono">
                  Self-check submissions, view own submission history and results
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
