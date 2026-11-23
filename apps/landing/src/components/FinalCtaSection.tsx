import { ArrowRight } from 'lucide-react';
import { loginUrl } from '../lib/auth';

export function FinalCtaSection() {
  return (
    <section data-nav-theme="dark" className="relative overflow-hidden bg-gradient-to-br from-[#2363CC] via-[#3978D8] to-[#1D54B5] py-20 sm:py-24">
      {/* Subtle architectural corner frame lines echoing the design reference CTA banner */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-6 sm:inset-10 max-w-[1120px] mx-auto"
      >
        <span className="absolute top-0 left-0 w-7 h-7 border-t border-l border-white/25 rounded-tl-md" />
        <span className="absolute top-0 right-0 w-7 h-7 border-t border-r border-white/25 rounded-tr-md" />
        <span className="absolute bottom-0 left-0 w-7 h-7 border-b border-l border-white/25 rounded-bl-md" />
        <span className="absolute bottom-0 right-0 w-7 h-7 border-b border-r border-white/25 rounded-br-md" />
      </div>

      <div className="relative z-10 max-w-3xl mx-auto px-5 sm:px-8 text-center">
        <p className="text-xs sm:text-sm font-medium text-white/85 tracking-wide mb-3">
          Unbounds Platform
        </p>
        <h2 className="text-[clamp(2rem,3.8vw,3.15rem)] leading-[1.12] tracking-[-0.02em] font-semibold text-white">
          Secure Your Enterprise AI.
        </h2>
        <p className="mt-4 text-base sm:text-[17px] leading-relaxed text-white/90 max-w-xl mx-auto">
          Sign in to manage your AI security and governance workspace.
        </p>

        <div className="mt-8 flex justify-center">
          <a
            href={loginUrl}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold text-[#0B1B48] bg-white hover:bg-[#F1F6FF] rounded-lg shadow-[0_10px_28px_rgba(11,27,72,0.2)] transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span>Login</span>
            <ArrowRight className="w-4 h-4 text-[#3978D8]" />
          </a>
        </div>
      </div>
    </section>
  );
}
