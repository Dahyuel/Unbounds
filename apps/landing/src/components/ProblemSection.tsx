import { Eye, FileWarning, ScanSearch, Terminal } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';

interface ChallengeCard {
  id: string;
  title: string;
  description: string;
  icon: typeof Terminal;
}

const CHALLENGES: ChallengeCard[] = [
  {
    id: 'prompt-manipulation',
    title: 'Malicious Prompt Manipulation',
    description:
      'Attackers craft inputs intended to override system instructions, bypass safeguards, or steer AI assistants into unauthorized behavior.',
    icon: Terminal,
  },
  {
    id: 'compromised-retrieval',
    title: 'Compromised Retrieved Content',
    description:
      'In RAG pipelines, hidden instructions or poisoned passages embedded inside enterprise documents can silently hijack model responses.',
    icon: FileWarning,
  },
  {
    id: 'visibility-control',
    title: 'Limited Visibility & Control',
    description:
      'Security teams often lack clear oversight into how employees and users interact with LLMs or whether organizational policies are enforced.',
    icon: Eye,
  },
  {
    id: 'untested-risks',
    title: 'Untested AI Attack Surfaces',
    description:
      'Conventional application scanners do not evaluate AI-native threats like indirect prompt injection, refusal induction, or opinion manipulation.',
    icon: ScanSearch,
  },
];

export function ProblemSection() {
  // Default to index 1 (second card) to faithfully echo the design reference's 4-card rhythm
  const [activeIndex, setActiveIndex] = useState<number>(1);

  return (
    <section id="problem" className="py-20 sm:py-28 bg-white scroll-mt-20">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        {/* Top Asymmetric 2-Column Header (Faithful to Reference) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-end mb-12 sm:mb-14">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold text-[#3978D8] tracking-wide mb-3">
              Why Unbounds
            </p>
            <h2 className="text-[clamp(1.85rem,3.2vw,2.75rem)] leading-[1.14] tracking-[-0.02em] font-semibold text-[#0B1B48]">
              Traditional Security Tools Were Not Built for Enterprise AI
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-[15px] sm:text-base leading-relaxed text-[#4F6080]">
              As organizations integrate LLMs, chatbots, and retrieval-augmented
              generation into daily workflows, natural language itself becomes an
              attack surface requiring dedicated security and governance.
            </p>
          </div>
        </div>

        {/* 4-Card Interactive Grid with Vibrant Accent Blue Featured Card */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {CHALLENGES.map((item, idx) => {
            const Icon = item.icon;
            const isHighlighted = idx === activeIndex;

            return (
              <motion.button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onFocus={() => setActiveIndex(idx)}
                onClick={() => setActiveIndex(idx)}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{
                  duration: 0.35,
                  delay: idx * 0.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`group text-left rounded-2xl p-6 sm:p-7 transition-all duration-200 flex flex-col justify-between min-h-[250px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3978D8] ${
                  isHighlighted
                    ? 'bg-gradient-to-br from-[#4486E8] via-[#3978D8] to-[#1D56B8] text-white shadow-[0_18px_38px_-12px_rgba(57,120,216,0.45)] -translate-y-0.5'
                    : 'bg-[#F1F6FF]/85 hover:bg-[#F1F6FF] text-[#0B1B48] border border-[#3978D8]/12'
                }`}
              >
                <div>
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center mb-8 transition-colors duration-200 ${
                      isHighlighted
                        ? 'bg-white/18 text-white'
                        : 'bg-white text-[#3978D8] border border-[#3978D8]/12'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  <h3
                    className={`text-lg font-semibold leading-snug mb-2.5 ${
                      isHighlighted ? 'text-white' : 'text-[#0B1B48]'
                    }`}
                  >
                    {item.title}
                  </h3>
                </div>

                <p
                  className={`text-sm leading-relaxed ${
                    isHighlighted ? 'text-white/90' : 'text-[#4F6080]'
                  }`}
                >
                  {item.description}
                </p>
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
