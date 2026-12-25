"use client";

import { Wrench } from "lucide-react";
import { LanguageSwitcher } from "@/i18n/language-switcher";
import { useT } from "@/i18n/locale-provider";
import "./maintenance.css";

function TalentgrowthosMark() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="maintenance-mark"
      role="img"
      aria-label="Talentgrowthos"
    >
      <rect width="64" height="64" rx="18" fill="#0F5C5A" />
      <path
        d="M18 42.5V21.5h8.2c6.4 0 10.4 3.5 10.4 8.7 0 5.3-4 8.8-10.4 8.8H24.8V42.5H18Zm6.8-9.4h1.3c2.7 0 4.3-1.4 4.3-3.6s-1.6-3.5-4.3-3.5h-1.3v7.1Z"
        fill="#F4FBFA"
      />
      <path
        d="M40.2 42.5 47.8 21.5h6.4L46.6 42.5h-6.4Z"
        fill="#17A39A"
      />
      <circle cx="49.6" cy="18.2" r="3.1" fill="#F3F1EB" />
    </svg>
  );
}

export function MaintenanceScreen() {
  const t = useT();

  return (
    <div className="maintenance-shell relative flex min-h-screen flex-col overflow-hidden text-white">
      <div className="maintenance-grid absolute inset-0" aria-hidden />
      <div className="maintenance-slash absolute inset-0" aria-hidden />

      <header className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10">
        <div className="flex items-center gap-3">
          <TalentgrowthosMark />
          <p className="maintenance-brand text-lg font-semibold tracking-[-0.02em] sm:text-xl">
            Talentgrowthos
          </p>
        </div>
        <LanguageSwitcher className="border-white/20 bg-white/10 text-white hover:bg-white/15 hover:text-white" />
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-6 py-10">
        <section className="maintenance-rise w-full max-w-xl rounded-[1.75rem] border border-white/10 bg-white/10 p-8 text-center shadow-[0_24px_80px_rgba(0,0,0,0.28)] backdrop-blur-md sm:p-12">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#17A39A]/20 text-[#9EE8E2]">
            <Wrench className="h-8 w-8" aria-hidden />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9EE8E2]">
            {t("Página en mantenimiento")}
          </p>
          <h1 className="maintenance-brand mt-4 text-[clamp(2rem,5vw,3.15rem)] font-semibold leading-[1.08] tracking-[-0.03em]">
            {t("Sistema en mantenimiento")}
          </h1>
          <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-white/75 sm:text-lg">
            {t(
              "Estamos realizando mejoras en la plataforma. Vuelve a intentarlo en unos minutos.",
            )}
          </p>
          <p className="mt-8 text-sm font-medium text-white/50">
            {t("Gracias por tu paciencia.")}
          </p>
        </section>
      </main>
    </div>
  );
}
