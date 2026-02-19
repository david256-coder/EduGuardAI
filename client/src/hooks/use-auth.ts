import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { User } from "@shared/models/auth";
import { getSupabasePromise } from "@/lib/supabase";
import { useEffect } from "react";

async function fetchUser(): Promise<User | null> {
  const supabase = await getSupabasePromise();
  const { data: { session } } = await supabase.auth.getSession();

  if (!session?.access_token) {
    return null;
  }

  const response = await fetch("/api/auth/user", {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`${response.status}: ${response.statusText}`);
  }

  return response.json();
}

async function logout(): Promise<void> {
  const supabase = await getSupabasePromise();
  await supabase.auth.signOut();
}

export function useAuth() {
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ["/api/auth/user"],
    queryFn: fetchUser,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    let mounted = true;
    getSupabasePromise().then((supabase) => {
      if (!mounted) return;
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, _session) => {
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      });
      return () => {
        subscription.unsubscribe();
      };
    });
    return () => { mounted = false; };
  }, [queryClient]);

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.setQueryData(["/api/auth/user"], null);
    },
  });

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
  };
}
