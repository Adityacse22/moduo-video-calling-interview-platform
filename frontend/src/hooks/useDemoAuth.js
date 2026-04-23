import { useUser as useClerkUser, useAuth as useClerkAuth } from "@clerk/clerk-react";

const DEMO_USER_ID = "demo_user_123";

const demoUser = {
  id: DEMO_USER_ID,
  clerkId: DEMO_USER_ID,
  fullName: "Aditya (Demo)",
  firstName: "Aditya",
  lastName: "(Demo)",
  imageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=Aditya",
  emailAddresses: [{ emailAddress: "demo@moduo.dev" }],
  primaryEmailAddress: { emailAddress: "demo@moduo.dev" },
};

export const isDemoModeActive = () => {
  return localStorage.getItem("moduo_demo_mode") === "true";
};

export const enableDemoMode = () => {
  localStorage.setItem("moduo_demo_mode", "true");
  window.location.reload();
};

export const disableDemoMode = () => {
  localStorage.removeItem("moduo_demo_mode");
  window.location.href = "/";
};

export function useUser() {
  const clerkUserHook = useClerkUser();

  if (isDemoModeActive()) {
    return {
      isLoaded: true,
      isSignedIn: true,
      user: demoUser,
    };
  }

  return clerkUserHook;
}

export function useAuth() {
  const clerkAuthHook = useClerkAuth();

  if (isDemoModeActive()) {
    return {
      ...clerkAuthHook,
      isLoaded: true,
      isSignedIn: true,
      userId: DEMO_USER_ID,
      getToken: async () => "DEMO_TOKEN_ADITYA",
    };
  }

  return clerkAuthHook;
}
