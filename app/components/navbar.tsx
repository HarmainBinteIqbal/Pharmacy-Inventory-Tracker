"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const navigationItems = [
  { label: "Medicines", href: "/medicines" },
  { label: "Suppliers", href: "/suppliers" },
  { label: "Batches", href: "/batches" },
  { label: "Sales", href: "/sales" },
  { label: "Alerts", href: "/alerts" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (pathname === "/login") {
    return null;
  }

  async function handleSignOut() {
    setErrorMessage("");
    setIsSigningOut(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) {
        setErrorMessage(error.message);
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to sign out.",
      );
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur-xl">
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          className="flex shrink-0 items-center gap-2.5 text-slate-900"
          href="/medicines"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-sm">
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
            >
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.4"
              />
            </svg>
          </span>
          <span>
            <span className="block text-sm font-semibold tracking-tight">
              Pharmacy Tracker
            </span>
            <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
              Inventory dashboard
            </span>
          </span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="order-3 flex w-full items-center gap-1 overflow-x-auto sm:order-none sm:w-auto"
        >
          {navigationItems.map(({ label, href }) => {
            const isActive = pathname === href || pathname.startsWith(`${href}/`);

            return (
              <Link
                aria-current={isActive ? "page" : undefined}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-100"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                }`}
                href={href}
                key={href}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          {errorMessage && (
            <p className="max-w-40 rounded-lg bg-red-50 px-3 py-2 text-right text-xs text-red-700" role="alert">
              {errorMessage}
            </p>
          )}
          <button
            className="button-secondary px-3 py-2 text-sm"
            disabled={isSigningOut}
            onClick={handleSignOut}
            type="button"
          >
            {isSigningOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>
    </header>
  );
}
