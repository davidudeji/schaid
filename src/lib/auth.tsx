import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiFetch, clearStoredTokens, getStoredToken, setStoredTokens } from './api';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  preferredName?: string;
  phone?: string;
  timeZone: string;
  isPlatformAdmin: boolean;
}

export interface MembershipInfo {
  id: string;
  institutionId: string;
  institution?: {
    id: string;
    name: string;
    shortCode: string;
    country: string;
    timeZone: string;
    status: string;
  };
  roleKeys: string[];
}

interface AuthState {
  user: AuthUser | null;
  activeInstitutionId: string | null;
  roleKeys: string[];
  permissions: string[];
  memberships: MembershipInfo[];
  loading: boolean;
  login: (email: string, password: string, institutionId?: string) => Promise<void>;
  switchInstitution: (institutionId: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeInstitutionId, setActiveInstitutionId] = useState<string | null>(null);
  const [roleKeys, setRoleKeys] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [memberships, setMemberships] = useState<MembershipInfo[]>([]);
  const [loading, setLoading] = useState(true);

  async function refreshMe() {
    if (!getStoredToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<{
        user: AuthUser;
        activeInstitutionId: string | null;
        roleKeys: string[];
        permissions: string[];
        memberships: MembershipInfo[];
      }>('/auth/me');
      setUser(me.user);
      setActiveInstitutionId(me.activeInstitutionId);
      setRoleKeys(me.roleKeys);
      setPermissions(me.permissions);
      setMemberships(me.memberships);
    } catch {
      clearStoredTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshMe();
  }, []);

  async function login(email: string, password: string, institutionId?: string) {
    const res = await apiFetch<{
      accessToken: string;
      refreshToken: string;
      user: AuthUser;
      activeInstitutionId: string | null;
      memberships: MembershipInfo[];
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, institutionId }),
    });
    setStoredTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    setActiveInstitutionId(res.activeInstitutionId);
    setMemberships(res.memberships);
    await refreshMe();
  }

  async function switchInstitution(institutionId: string) {
    const res = await apiFetch<{
      accessToken: string;
      activeInstitutionId: string;
      roleKeys: string[];
      permissions: string[];
    }>('/auth/switch-institution', {
      method: 'POST',
      body: JSON.stringify({ institutionId }),
    });
    setStoredTokens(res.accessToken);
    setActiveInstitutionId(res.activeInstitutionId);
    setRoleKeys(res.roleKeys);
    setPermissions(res.permissions);
  }

  async function logout() {
    try {
      const refreshToken = localStorage.getItem('schaid_refresh_token') ?? undefined;
      await apiFetch('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // ignore network error on logout
    }
    clearStoredTokens();
    setUser(null);
    setActiveInstitutionId(null);
    setRoleKeys([]);
    setPermissions([]);
    setMemberships([]);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        activeInstitutionId,
        roleKeys,
        permissions,
        memberships,
        loading,
        login,
        switchInstitution,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
