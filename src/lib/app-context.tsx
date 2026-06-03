import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { hexToOklchVars, getReadableForeground } from "@/lib/color";

export type Plan = "essencial" | "pro";

export type Profile = {
  id: string;
  user_id: string;
  business_name: string;
  logo_url: string | null;
  theme_color: string;
  is_dark_mode: boolean;
  plan: Plan;
};

type AppCtx = {
  userId: string | null;
  loading: boolean;
  profile: Profile | null;
  hasAccess: boolean;
  refreshProfile: () => Promise<void>;
  toggleDark: () => Promise<void>;
  setProfile: (p: Profile) => void;
};

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (uid: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", uid)
      .maybeSingle();

    if (data) {
      setProfileState(data as Profile);
    } else {
      // Usuário sem perfil = sem licença
      setProfileState(null);
    }
  }, []);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const uid = session?.user?.id ?? null;
      setUserId(uid);
      if (uid) setTimeout(() => loadProfile(uid), 0);
      else setProfileState(null);
    });

    supabase.auth.getSession().then(({ data }) => {
      const uid = data.session?.user?.id ?? null;
      setUserId(uid);
      if (uid) loadProfile(uid).finally(() => setLoading(false));
      else setLoading(false);
    });

    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  useEffect(() => {
    const root = document.documentElement;
    if (profile?.is_dark_mode) root.classList.add("dark");
    else root.classList.remove("dark");

    const color = profile?.theme_color || "#F2490C";
    const { light, dark } = hexToOklchVars(color);
    const fg = getReadableForeground(color);

    root.style.setProperty("--primary", profile?.is_dark_mode ? dark : light);
    root.style.setProperty("--primary-foreground", fg);
    root.style.setProperty("--ring", profile?.is_dark_mode ? dark : light);
    root.style.setProperty("--sidebar-primary", profile?.is_dark_mode ? dark : light);
  }, [profile?.theme_color, profile?.is_dark_mode]);

  const refreshProfile = useCallback(async () => {
    if (userId) await loadProfile(userId);
  }, [userId, loadProfile]);

  const toggleDark = useCallback(async () => {
    if (!profile) return;
    const next = !profile.is_dark_mode;
    setProfileState({ ...profile, is_dark_mode: next });
    await supabase
      .from("profiles")
      .update({ is_dark_mode: next })
      .eq("user_id", profile.user_id);
  }, [profile]);

  // Tem acesso se tem perfil com plano essencial ou pro
  const hasAccess = profile?.plan === "essencial" || profile?.plan === "pro";

  return (
    <Ctx.Provider value={{ userId, loading, profile, hasAccess, refreshProfile, toggleDark, setProfile: setProfileState }}>
      {children}
    </Ctx.Provider>
  );
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp must be inside AppProvider");
  return c;
}
