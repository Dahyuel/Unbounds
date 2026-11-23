import { HelpCircle, Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { loginUrl } from '../lib/auth';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What stage of development is Unbounds currently in?',
    answer:
      'Unbounds is in active development, with a focus on enterprise AI security, governance, and RAG application assessment.',
  },
  {
    question:
      'Can organizations adopt Safe Harbor and RAG Security Assessment separately?',
    answer:
      'Yes. While Safe Harbor and RAG Security Assessment complement each other, they are architected as independent modules. Organizations will be able to deploy both together or adopt a single module on its own.',
  },
  {
    question:
      'Does the planned on-premises deployment require Unbounds Cloud connectivity?',
    answer:
      'No. Both full on-premises deployment and standalone module on-premises deployment are being architected to operate within your private infrastructure without mandatory connectivity to Unbounds Cloud.',
  },
  {
    question: 'What types of AI applications is Unbounds designed for?',
    answer:
      'Unbounds is designed for organizations building or operating Large Language Model (LLM) applications, internal enterprise assistants, customer-facing chatbots, and Retrieval-Augmented Generation (RAG) systems connected to enterprise documents and knowledge bases.',
  },
  {
    question:
      'How does RAG Security Assessment differ from traditional security scanners?',
    answer:
      'Traditional scanners focus on code or network flaws and do not inspect AI retrieval mechanics. RAG Security Assessment specifically evaluates indirect prompt injection, document and retrieval poisoning, refusal induction, and opinion manipulation—delivering evidence-based reports that explain observed behavior.',
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      className="py-20 sm:py-28 bg-[#F8FAFF] border-t border-[#3978D8]/10 scroll-mt-20"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        {/* Centered Header Matching Design Reference */}
        <div className="max-w-xl mx-auto text-center mb-12 sm:mb-14">
          <p className="text-xs font-semibold text-[#3978D8] tracking-wide mb-3">
            FAQ
          </p>
          <h2 className="text-[clamp(1.9rem,3.4vw,2.75rem)] leading-[1.14] tracking-[-0.02em] font-semibold text-[#0B1B48]">
            Your Questions Answered
          </h2>
          <p className="mt-3.5 text-[15px] sm:text-base text-[#4F6080]">
            Key details about Unbounds&apos; architecture and security modules.
          </p>
        </div>

        {/* Split Layout Faithful to Design Reference: Blue Card Left + Accordion Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Blue Support Card */}
          <div className="lg:col-span-4 rounded-2xl bg-gradient-to-br from-[#4486E8] via-[#3978D8] to-[#1D56B8] text-white p-7 sm:p-8 flex flex-col justify-between min-h-[310px] shadow-[0_18px_40px_-16px_rgba(57,120,216,0.42)]">
            <div>
              <div className="w-12 h-12 rounded-xl bg-white/18 flex items-center justify-center mb-6">
                <HelpCircle className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-2xl font-semibold leading-snug">
                Have more questions?
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-white/90">
                Sign in to access your Unbounds workspace and AI security tools.
              </p>
            </div>

            <div className="mt-8">
              <a
                href={loginUrl}
                className="inline-flex items-center justify-center w-full px-5 py-3 text-sm font-semibold text-[#0B1B48] bg-white hover:bg-[#F1F6FF] rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Login
              </a>
            </div>
          </div>

          {/* Right Expandable Accordion List */}
          <div className="lg:col-span-8 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              const panelId = `faq-panel-${idx}`;
              const buttonId = `faq-button-${idx}`;

              return (
                <div
                  key={item.question}
                  className="rounded-xl bg-white border border-[#3978D8]/14 overflow-hidden transition-colors"
                >
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full px-5 sm:px-6 py-4 sm:py-5 text-left flex items-center justify-between gap-4 hover:bg-[#F1F6FF]/50 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#3978D8]"
                  >
                    <span className="text-sm sm:text-[15px] font-semibold text-[#0B1B48] leading-snug">
                      {item.question}
                    </span>
                    <span className="w-7 h-7 rounded-lg bg-[#F1F6FF] text-[#3978D8] flex items-center justify-center shrink-0">
                      {isOpen ? (
                        <Minus className="w-4 h-4" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className="px-5 sm:px-6 pb-5 pt-1 text-sm leading-relaxed text-[#4F6080] border-t border-[#3978D8]/8"
                    >
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
