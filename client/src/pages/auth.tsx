import { useState } from "react";
import { Shield, Terminal, Lock, Mail, User, Eye, EyeOff, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { getSupabasePromise } from "@/lib/supabase";
import { queryClient } from "@/lib/queryClient";
import { useTheme } from "@/components/theme-provider";
import { Moon, Sun } from "lucide-react";

type AuthMode = "login" | "register";

export default function AuthPage() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { theme, toggleTheme } = useTheme();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const supabase = await getSupabasePromise();

      if (mode === "register") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { first_name: firstName, last_name: lastName },
          },
        });

        if (error) {
          toast({ title: "Registration Failed", description: error.message, variant: "destructive" });
          setIsLoading(false);
          return;
        }

        if (data.session) {
          const res = await fetch("/api/auth/sync", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${data.session.access_token}`,
            },
            body: JSON.stringify({ firstName, lastName }),
          });

          if (!res.ok) {
            const errData = await res.json();
            toast({ title: "Registration Failed", description: errData.message, variant: "destructive" });
            setIsLoading(false);
            return;
          }
        }

        if (data.user && !data.session) {
          toast({ title: "Check Your Email", description: "A confirmation link has been sent to your email address." });
          setIsLoading(false);
          return;
        }

        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
        toast({ title: "Registration Successful", description: "Welcome to EduGuard AI!" });
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          toast({ title: "Login Failed", description: error.message, variant: "destructive" });
          setIsLoading(false);
          return;
        }

        if (data.session) {
          const res = await fetch("/api/auth/user", {
            headers: {
              Authorization: `Bearer ${data.session.access_token}`,
            },
          });

          if (!res.ok) {
            toast({ title: "Login Failed", description: "Could not retrieve user profile", variant: "destructive" });
            setIsLoading(false);
            return;
          }
        }

        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "An unexpected error occurred", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const switchMode = () => {
    setMode(mode === "login" ? "register" : "login");
    setEmail("");
    setPassword("");
    setFirstName("");
    setLastName("");
  };

  return (
    <div className="min-h-screen bg-background retro-grid flex items-center justify-center p-4">
      <div className="absolute top-4 right-4">
        <Button size="icon" variant="ghost" onClick={toggleTheme} data-testid="button-auth-theme">
          {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </Button>
      </div>

      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-10 h-10 bg-primary flex items-center justify-center rounded-md">
              <Shield className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="retro-heading text-3xl tracking-wider">EduGuard AI</span>
          </div>
          <p className="text-xs font-mono text-muted-foreground tracking-widest uppercase">
            AI Governance & Academic Integrity Platform
          </p>
        </div>

        <Card data-testid="card-auth">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-1.5 px-2 py-1.5 border-b border-border bg-muted -mx-6 -mt-6 rounded-t-md">
              <div className="w-2 h-2 rounded-full bg-red-400" />
              <div className="w-2 h-2 rounded-full bg-yellow-400" />
              <div className="w-2 h-2 rounded-full bg-green-400" />
              <span className="ml-2 text-[10px] font-mono text-muted-foreground">
                {mode === "login" ? "auth_login" : "auth_register"}_terminal
              </span>
            </div>
            <div className="pt-4">
              <p className="text-xs font-mono text-muted-foreground mb-1">
                $ eduguard auth --mode {mode}
              </p>
              <h2 className="retro-heading text-2xl" data-testid="text-auth-title">
                {mode === "login" ? "Welcome Back" : "Create Account"}
              </h2>
              <p className="text-xs font-mono text-muted-foreground mt-1">
                {mode === "login"
                  ? "Enter your credentials to access the system"
                  : "Register a new account to get started"}
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="firstName" className="text-xs font-mono">First Name</Label>
                    <div className="relative">
                      <User className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <Input
                        id="firstName"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="First"
                        className="pl-8 font-mono text-sm"
                        data-testid="input-first-name"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="lastName" className="text-xs font-mono">Last Name</Label>
                    <div className="relative">
                      <User className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <Input
                        id="lastName"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Last"
                        className="pl-8 font-mono text-sm"
                        data-testid="input-last-name"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-mono">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@institution.edu"
                    required
                    className="pl-8 font-mono text-sm"
                    data-testid="input-email"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-mono">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === "register" ? "Min 6 characters" : "Enter password"}
                    required
                    minLength={mode === "register" ? 6 : undefined}
                    className="pl-8 pr-9 font-mono text-sm"
                    data-testid="input-password"
                  />
                  <button
                    type="button"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPassword(!showPassword)}
                    data-testid="button-toggle-password"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={isLoading}
                data-testid="button-submit-auth"
              >
                {isLoading ? (
                  <span className="font-mono text-xs">Processing...</span>
                ) : (
                  <>
                    <Terminal className="w-4 h-4 mr-2" />
                    <span className="font-mono text-xs">
                      {mode === "login" ? "Log In" : "Create Account"}
                    </span>
                    <ChevronRight className="w-3 h-3 ml-1" />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-4 pt-4 border-t border-border text-center">
              <p className="text-xs font-mono text-muted-foreground">
                {mode === "login" ? "Don't have an account?" : "Already have an account?"}{" "}
                <button
                  onClick={switchMode}
                  className="text-primary underline underline-offset-2"
                  data-testid="button-switch-auth-mode"
                >
                  {mode === "login" ? "Register" : "Log In"}
                </button>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
