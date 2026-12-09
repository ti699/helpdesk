import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

type AppRole = 'solicitante' | 'agente_ti' | 'agente_manutencao' | 'admin';
export type AssetAccessLevel = 'consulta' | 'operador' | 'gestor';

interface Profile {
  active: boolean;
  deactivated_at?: string | null;
  deactivated_by?: string | null;
  id: string;
  nome: string;
  email: string;
  telefone: string | null;
  funcao: string | null;
  setor: string | null;
  foto_perfil: string | null;
  num_anydesk: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  role: AppRole | null;
  managementReportAccess: boolean;
  assetAccess: AssetAccessLevel | null;
  loading: boolean;
  isPasswordRecovery: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, profileData: Partial<Profile>, inviteToken?: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [managementReportAccess, setManagementReportAccess] = useState(false);
  const [assetAccess, setAssetAccess] = useState<AssetAccessLevel | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const fetchProfile = async (userId: string) => {
    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (profileData) {
        if (profileData.active === false) {
          await supabase.auth.signOut();
          setUser(null);
          setSession(null);
          setProfile(null);
          setRole(null);
          setManagementReportAccess(false);
          setAssetAccess(null);
          return;
        }

        setProfile(profileData as Profile);
      }

      const { data: roleData } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();

      const assignedRole = (roleData?.role as AppRole | undefined) || 'solicitante';

      if (!roleData) {
        // Fallback: se não tem role no banco, assumir solicitante
        console.warn('User has no role assigned, defaulting to solicitante');
      }

      if (assignedRole === 'admin') {
        setManagementReportAccess(true);
        setAssetAccess('gestor');
      } else {
        const [{ data: managementAccessData }, { data: assetAccessData }] = await Promise.all([
          supabase
            .from('management_report_access')
            .select('user_id')
            .eq('user_id', userId)
            .maybeSingle(),
          supabase
            .from('asset_module_access')
            .select('access_level')
            .eq('user_id', userId)
            .maybeSingle(),
        ]);

        setManagementReportAccess(!!managementAccessData);
        setAssetAccess((assetAccessData?.access_level as AssetAccessLevel | undefined) || null);
      }

      setRole(assignedRole);
    } catch (error) {
      console.error('Error fetching profile:', error);
      setManagementReportAccess(false);
      setAssetAccess(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    let hydrationRequest = 0;
    const hasRecoveryTypeInUrl = () => {
      const queryType = new URLSearchParams(window.location.search).get('type');
      const hashType = new URLSearchParams(window.location.hash.slice(1)).get('type');
      return queryType === 'recovery' || hashType === 'recovery';
    };

    if (hasRecoveryTypeInUrl()) {
      setIsPasswordRecovery(true);
    }

    const hydrateSession = (nextSession: Session | null) => {
      const request = ++hydrationRequest;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (!nextSession?.user) {
        setProfile(null);
        setRole(null);
        setManagementReportAccess(false);
        setAssetAccess(null);
        if (!cancelled && request === hydrationRequest) setLoading(false);
        return;
      }

      setLoading(true);
      setTimeout(async () => {
        await fetchProfile(nextSession.user.id);
        if (!cancelled && request === hydrationRequest) setLoading(false);
      }, 0);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (event === 'SIGNED_OUT') {
          setIsPasswordRecovery(false);
        } else if (event === 'PASSWORD_RECOVERY' || hasRecoveryTypeInUrl()) {
          setIsPasswordRecovery(true);
        }

        if (event === 'TOKEN_REFRESHED') {
          setSession(nextSession);
          setUser(nextSession?.user ?? null);
          return;
        }

        hydrateSession(nextSession);
      }
    );

    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      hydrateSession(currentSession);
    });

    return () => {
      cancelled = true;
      hydrationRequest += 1;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error && data.user) {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('active')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profileData?.active === false) {
        await supabase.auth.signOut();
        return { error: new Error('Usuário desativado. Procure o administrador do sistema.') };
      }
    }

    return { error };
  };

  const signUp = async (
    email: string,
    password: string,
    profileData: Partial<Profile>,
    _inviteToken?: string
  ) => {
    // Role assignment is now handled server-side by the handle_new_user() trigger
    // The trigger automatically:
    // 1. Creates the profile
    // 2. Checks for valid invitations and assigns the appropriate role
    // 3. Marks invitations as used

    const redirectUrl = `${window.location.origin}/`;

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          nome: profileData.nome,
          telefone: profileData.telefone,
          funcao: profileData.funcao,
          setor: profileData.setor,
          num_anydesk: profileData.num_anydesk,
        },
      },
    });

    return { error };
  };

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    setRole(null);
    setManagementReportAccess(false);
    setAssetAccess(null);
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  };

  const resetPassword = async (email: string) => {
    const redirectUrl = `${window.location.origin}/redefinir-senha`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl,
    });
    return { error };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        role,
        managementReportAccess,
        assetAccess,
        loading,
        isPasswordRecovery,
        signIn,
        signUp,
        signInWithGoogle,
        signOut,
        refreshProfile,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
