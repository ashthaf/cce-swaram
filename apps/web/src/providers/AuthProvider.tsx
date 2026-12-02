import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { DEFAULT_COLLEGE_DOMAIN, normalizeDomain } from "@/lib/validation";
import type { Database } from "@/types/database";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Department = Database["public"]["Tables"]["departments"]["Row"];

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  departments: Department[];
  allowedDomains: string[];
  isLoading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [allowedDomains, setAllowedDomains] = useState<string[]>([DEFAULT_COLLEGE_DOMAIN]);
  const [isLoading, setIsLoading] = useState(true);

  const loadBootstrapConfig = useCallback(async () => {
    const [deptRes, configRes] = await Promise.all([
      supabase.from("departments").select("*").order("name", { ascending: true }),
      supabase
        .from("app_config")
        .select("value")
        .eq("key", "allowed_email_domains")
        .maybeSingle(),
    ]);

    if (deptRes.data) {
      setDepartments(deptRes.data);
    }

    if (configRes.data?.value && Array.isArray(configRes.data.value)) {
      const domains = configRes.data.value
        .filter((item): item is string => typeof item === "string")
        .map(normalizeDomain)
        .filter(Boolean);
      if (domains.length > 0) {
        setAllowedDomains(domains);
      }
    }
  }, []);

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (!error && data) {
      setProfile(data);
    } else {
      setProfile(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user?.id) {
      await loadProfile(session.user.id);
    }
  }, [loadProfile, session?.user?.id]);

  useEffect(() => {
    let active = true;

    async function init() {
      setIsLoading(true);
      await loadBootstrapConfig();
      const {
        data: { session: initialSession },
      } = await supabase.auth.getSession();

      if (!active) return;
      setSession(initialSession);
      if (initialSession?.user?.id) {
        await loadProfile(initialSession.user.id);
      }
      if (active) setIsLoading(false);
    }

    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user?.id) {
        void loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadBootstrapConfig, loadProfile]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        departments,
        allowedDomains,
        isLoading,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
