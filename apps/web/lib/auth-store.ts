import { create } from "zustand";
import type { AuthUser } from "./auth-types";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated"; //type for the authentication status, which can be one of three values: "loading", "authenticated", or "unauthenticated". This type is used to represent the current state of the user's authentication in the application.

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  status: AuthStatus;
  setSession: (user: AuthUser, accessToken: string) => void;
  setStatus: (status: AuthStatus) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  status: "loading",
  setSession: (user, accessToken) =>
    set({ user, accessToken, status: "authenticated" }),
  setStatus: (status) => set({ status }),
  clearSession: () =>
    set({ user: null, accessToken: null, status: "unauthenticated" }),
}));