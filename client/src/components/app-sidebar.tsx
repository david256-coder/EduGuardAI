import { Shield, FileSearch, ScrollText, Users, BarChart3, Webhook, LogOut, Moon, Sun, UserCog, BookOpen } from "lucide-react";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/components/theme-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarSeparator,
} from "@/components/ui/sidebar";

type NavItem = { title: string; url: string; icon: any; roles: string[] };

const allNavItems: NavItem[] = [
  { title: "Dashboard", url: "/", icon: BarChart3, roles: ["admin", "faculty", "student"] },
  { title: "AI Detection", url: "/detect", icon: FileSearch, roles: ["admin", "faculty", "student"] },
  { title: "Submissions", url: "/submissions", icon: ScrollText, roles: ["admin", "faculty", "student"] },
  { title: "Portfolio", url: "/portfolio", icon: BookOpen, roles: ["admin", "faculty", "student"] },
  { title: "Faculty Review", url: "/review", icon: Users, roles: ["admin", "faculty"] },
];

const govNavItems: NavItem[] = [
  { title: "Policy Engine", url: "/policies", icon: Shield, roles: ["admin", "faculty"] },
  { title: "Analytics", url: "/analytics", icon: BarChart3, roles: ["admin", "faculty"] },
  { title: "Automations", url: "/automations", icon: Webhook, roles: ["admin"] },
];

const adminNavItems: NavItem[] = [
  { title: "User Management", url: "/users", icon: UserCog, roles: ["admin"] },
];

const roleBadgeVariant: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  admin: "destructive",
  faculty: "default",
  student: "secondary",
};

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const userRole = user?.role || "student";

  const filterByRole = (items: NavItem[]) => items.filter(item => item.roles.includes(userRole));

  const mainItems = filterByRole(allNavItems);
  const govItems = filterByRole(govNavItems);
  const adminItems = filterByRole(adminNavItems);

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <Link href="/" data-testid="link-home">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-primary flex items-center justify-center rounded-md">
              <Shield className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="retro-heading text-xl tracking-wider text-foreground">EduGuard AI</h1>
              <p className="text-[10px] font-mono text-muted-foreground tracking-widest uppercase">AI Governance</p>
            </div>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="font-mono text-[10px] tracking-widest uppercase">
            Operations
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url}
                    data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <Link href={item.url}>
                      <item.icon className="w-4 h-4" />
                      <span className="font-mono text-xs">{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {govItems.length > 0 && (
          <>
            <SidebarSeparator />
            <SidebarGroup>
              <SidebarGroupLabel className="font-mono text-[10px] tracking-widest uppercase">
                Governance
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {govItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={location === item.url}
                        data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                      >
                        <Link href={item.url}>
                          <item.icon className="w-4 h-4" />
                          <span className="font-mono text-xs">{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}

        {adminItems.length > 0 && (
          <>
            <SidebarSeparator />
            <SidebarGroup>
              <SidebarGroupLabel className="font-mono text-[10px] tracking-widest uppercase">
                Administration
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {adminItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={location === item.url}
                        data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                      >
                        <Link href={item.url}>
                          <item.icon className="w-4 h-4" />
                          <span className="font-mono text-xs">{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>

      <SidebarFooter className="p-3">
        <div className="flex items-center gap-2 mb-2">
          <Button
            size="icon"
            variant="ghost"
            onClick={toggleTheme}
            data-testid="button-theme-toggle"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>
        </div>
        {user && (
          <div className="flex items-center gap-2">
            <Avatar className="w-7 h-7">
              <AvatarImage src={user.profileImageUrl || ""} />
              <AvatarFallback className="text-[10px] font-mono bg-primary text-primary-foreground">
                {(user.firstName?.[0] || "") + (user.lastName?.[0] || "")}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-mono truncate">{user.firstName} {user.lastName}</p>
                <Badge
                  variant={roleBadgeVariant[userRole] || "outline"}
                  className="font-mono text-[8px] px-1 py-0"
                  data-testid="badge-user-role"
                >
                  {userRole.toUpperCase()}
                </Badge>
              </div>
              <p className="text-[10px] text-muted-foreground truncate">{user.email}</p>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => logout()}
              data-testid="button-logout"
            >
              <LogOut className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
