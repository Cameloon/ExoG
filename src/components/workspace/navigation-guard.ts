import { createContext } from "react";

export const WorkspaceNavigationGuardContext = createContext<{
  register: (guard: () => boolean) => () => void;
  canNavigate: () => boolean;
} | null>(null);
