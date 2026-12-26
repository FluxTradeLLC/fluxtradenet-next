"use client";

import { HeaderAuthActions } from "@/components/HeaderAuthActions";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const navLinks = [
  { label: "Automated Strategies", href: "/#strategies" },
  { label: "FREE Indicators", href: "/#indicators" },
  { label: "FREE Trade Analyzer", href: "/analyzer" },
  { label: "Backtest Explorer", href: "/backtests/explorer" },
  { label: "Pricing", href: "/pricing" },
  // { label: "Affiliates", href: "/affiliates" },
  // { label: "Support", href: "/support" },
  // { label: "Live Stream", href: "/stream" },
];

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-border/60 bg-black/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 lg:px-8">
        <Link
          href="/"
          className="group flex items-center gap-3"
          onClick={() => setMenuOpen(false)}
        >
          <Image
            src="/logo.png"
            alt="FluxTrade logo"
            width={48}
            height={48}
            className="h-10 w-auto transition-transform duration-300 group-hover:scale-105"
            priority
          />
          <span className="hidden text-xl font-bold italic tracking-tight sm:block lg:hidden xl:block">
            FluxTrade
          </span>
        </Link>

        <nav className="hidden items-center gap-6 whitespace-nowrap lg:flex xl:gap-8" aria-label="Main">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="text-sm text-muted transition-colors hover:text-[#02C064]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 whitespace-nowrap lg:flex">
          <HeaderAuthActions layout="desktop" />
        </div>

        <button
          type="button"
          className="rounded-lg border border-border p-2 text-white lg:hidden"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? (
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </div>

      {menuOpen && (
        <nav
          className="border-t border-border bg-black px-6 py-4 lg:hidden"
          aria-label="Mobile"
        >
          <div className="flex flex-col gap-4 text-center">
            {navLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="text-base text-muted transition-colors hover:text-[#02C064]"
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <hr className="border-border" />
            <HeaderAuthActions
              layout="mobile"
              onNavigate={() => setMenuOpen(false)}
            />
          </div>
        </nav>
      )}
    </header>
  );
}
