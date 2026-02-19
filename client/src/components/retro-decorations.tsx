import { Shield, Terminal, Cpu, Eye, FileText, BarChart3, Settings, Zap, Lock, AlertTriangle, CheckCircle, XCircle } from "lucide-react";

export function PixelCorner({ className = "" }: { className?: string }) {
  return (
    <div className={`absolute w-2 h-2 bg-primary ${className}`} />
  );
}

export function RetroTerminalHeader({ title, status = "active" }: { title: string; status?: "active" | "idle" | "error" }) {
  const statusColors = {
    active: "bg-green-500",
    idle: "bg-yellow-500",
    error: "bg-red-500",
  };

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-muted border-b border-border">
      <div className="flex items-center gap-1">
        <div className={`w-2 h-2 rounded-full ${statusColors[status]}`} />
        <div className="w-2 h-2 rounded-full bg-yellow-500 opacity-50" />
        <div className="w-2 h-2 rounded-full bg-red-500 opacity-50" />
      </div>
      <span className="retro-heading text-xs text-muted-foreground tracking-wider uppercase">{title}</span>
    </div>
  );
}

export function RetroStatusIndicator({ value, max = 100 }: { value: number; max?: number }) {
  const percentage = (value / max) * 100;
  const blocks = Math.round(percentage / 5);
  const getColor = () => {
    if (percentage <= 30) return "text-green-500";
    if (percentage <= 60) return "text-yellow-500";
    return "text-red-500";
  };

  return (
    <div className="flex items-center gap-2 font-mono text-xs">
      <span className={getColor()}>
        {"█".repeat(blocks)}{"░".repeat(20 - blocks)}
      </span>
      <span className="text-muted-foreground">{Math.round(percentage)}%</span>
    </div>
  );
}

export function RetroIcon({ icon, size = "md" }: { icon: string; size?: "sm" | "md" | "lg" }) {
  const sizeClasses = {
    sm: "w-4 h-4",
    md: "w-5 h-5",
    lg: "w-6 h-6",
  };

  const icons: Record<string, React.ReactNode> = {
    shield: <Shield className={sizeClasses[size]} />,
    terminal: <Terminal className={sizeClasses[size]} />,
    cpu: <Cpu className={sizeClasses[size]} />,
    eye: <Eye className={sizeClasses[size]} />,
    file: <FileText className={sizeClasses[size]} />,
    chart: <BarChart3 className={sizeClasses[size]} />,
    settings: <Settings className={sizeClasses[size]} />,
    zap: <Zap className={sizeClasses[size]} />,
    lock: <Lock className={sizeClasses[size]} />,
    alert: <AlertTriangle className={sizeClasses[size]} />,
    check: <CheckCircle className={sizeClasses[size]} />,
    x: <XCircle className={sizeClasses[size]} />,
  };

  return <>{icons[icon] || <Terminal className={sizeClasses[size]} />}</>;
}

export function AsciiDivider() {
  return (
    <div className="text-muted-foreground text-xs font-mono py-1 select-none opacity-40">
      ════════════════════════════════════════
    </div>
  );
}

export function RetroTag({ label, variant = "default" }: { label: string; variant?: "default" | "success" | "warning" | "danger" }) {
  const variantClasses = {
    default: "border-primary text-primary",
    success: "border-green-500 text-green-600 dark:text-green-400",
    warning: "border-yellow-500 text-yellow-600 dark:text-yellow-400",
    danger: "border-red-500 text-red-600 dark:text-red-400",
  };

  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-mono border ${variantClasses[variant]} bg-transparent`}>
      [{label}]
    </span>
  );
}
