import { createContext, useContext } from "react";
import type { User } from "./types";

export const UserContext = createContext<User | null>(null);

/** The signed-in user. Every page is only shown once there is one. */
export function useUser(): User {
  const user = useContext(UserContext);
  if (!user) throw new Error("useUser needs AuthGate around it");
  return user;
}
