import React, { createContext, useContext, useEffect, useState } from "react";
import { PREVIEW_USERS } from "../data/seedData";
import { apiRequest, clearStoredTokens, getStoredToken, IS_LIVE_API, setStoredTokens } from "../services/api";
import { User, UserRole } from "../types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isLiveApi: boolean;
  loginLive: (email: string, password: string) => Promise<void>;
  registerLive: (fullName: string, email: string, password: string, semester: string) => Promise<string>;
  enterPreviewRole: (role: UserRole) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const PREVIEW_ROLE_KEY = "ashu_preview_role";

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const hydrate = async () => {
      if (IS_LIVE_API) {
        const token = getStoredToken();
        if (token) {
          try {
            const me = await apiRequest<User>("/api/auth/me");
            setUser(me);
          } catch {
            clearStoredTokens();
          }
        }
      } else {
        const savedRole = localStorage.getItem(PREVIEW_ROLE_KEY) as UserRole | null;
        if (savedRole) {
          const found = PREVIEW_USERS.find((u) => u.role === savedRole && u.status === "approved");
          if (found) setUser(found);
        }
      }
      setLoading(false);
    };
    hydrate();
  }, []);

  const loginLive = async (email: string, password: string) => {
    const data = await apiRequest<{
      access_token: string;
      refresh_token: string;
      user: User;
    }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setStoredTokens(data.access_token, data.refresh_token);
    setUser(data.user);
  };

  const registerLive = async (fullName: string, email: string, password: string, semester: string) => {
    const data = await apiRequest<{ message: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        full_name: fullName,
        email,
        password,
        semester_label: semester,
      }),
    });
    return data.message;
  };

  const enterPreviewRole = (role: UserRole) => {
    const found = PREVIEW_USERS.find((u) => u.role === role && u.status === "approved") || PREVIEW_USERS[0];
    localStorage.setItem(PREVIEW_ROLE_KEY, role);
    setUser(found);
  };

  const logout = () => {
    clearStoredTokens();
    localStorage.removeItem(PREVIEW_ROLE_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, isLiveApi: IS_LIVE_API, loginLive, registerLive, enterPreviewRole, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
