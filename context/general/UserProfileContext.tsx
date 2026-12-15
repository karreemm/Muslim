"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";

export interface UserProfile {
  nameEn: string;
  nameAr: string;
  prompted: boolean;
}

interface UserProfileContextValue {
  profile: UserProfile;
  isHydrated: boolean;
  needsPrompt: boolean;
  setNames: (names: { nameEn: string; nameAr: string }) => boolean;
  skipPrompt: () => void;
}

const DEFAULT_PROFILE: UserProfile = {
  nameEn: "",
  nameAr: "",
  prompted: false,
};

function isUserProfile(value: unknown): value is Partial<UserProfile> {
  return Boolean(value) && typeof value === "object";
}

const UserProfileContext = createContext<UserProfileContextValue | undefined>(
  undefined,
);

export function UserProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const stored = readJSON<Partial<UserProfile>>(
      STORAGE_KEYS.userProfile,
      DEFAULT_PROFILE,
      isUserProfile,
    );
    setProfile({
      nameEn: typeof stored.nameEn === "string" ? stored.nameEn : "",
      nameAr: typeof stored.nameAr === "string" ? stored.nameAr : "",
      prompted: stored.prompted === true,
    });
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    writeJSON(STORAGE_KEYS.userProfile, profile);
  }, [profile, isHydrated]);

  const setNames = useCallback((names: { nameEn: string; nameAr: string }) => {
    const nameEn = names.nameEn.trim();
    const nameAr = names.nameAr.trim();
    if (!nameEn || !nameAr) return false;
    setProfile({ nameEn, nameAr, prompted: true });
    return true;
  }, []);

  const skipPrompt = useCallback(() => {
    setProfile((current) => ({ ...current, prompted: true }));
  }, []);

  const hasBothNames = Boolean(profile.nameEn.trim() && profile.nameAr.trim());

  return (
    <UserProfileContext.Provider
      value={{
        profile,
        isHydrated,
        needsPrompt: isHydrated && !profile.prompted && !hasBothNames,
        setNames,
        skipPrompt,
      }}
    >
      {children}
    </UserProfileContext.Provider>
  );
}

export function useUserProfile() {
  const context = useContext(UserProfileContext);
  if (!context) {
    throw new Error("useUserProfile must be used within a UserProfileProvider");
  }
  return context;
}
