"use client";

import { createContext, useContext, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";

interface NavCtx {
  navigate: (query: string) => void;
  pending: boolean;
}
const Ctx = createContext<NavCtx>({ navigate: () => {}, pending: false });

/** Filter changes update the URL; the server re-renders the view. `pending` dims content meanwhile. */
export function NavProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const navigate = (query: string) =>
    startTransition(() => {
      router.replace(`/${query}`, { scroll: false });
    });
  return <Ctx.Provider value={{ navigate, pending }}>{children}</Ctx.Provider>;
}

export const useNav = () => useContext(Ctx);

export function PendingArea({ children }: { children: ReactNode }) {
  const { pending } = useNav();
  return (
    <main
      aria-busy={pending}
      className={`transition-opacity duration-200 ${pending ? "opacity-50" : "opacity-100"}`}
    >
      {children}
    </main>
  );
}
