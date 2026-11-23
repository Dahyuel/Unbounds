import { ArrowUpRight, Boxes, Check, Cloud, Server } from 'lucide-react';
import { motion } from 'motion/react';
import { loginUrl } from '../lib/auth';

interface DeploymentOption {
  id: string;
  name: string;
  kicker: string;
  description: string;
  featured?: boolean;
  icon: typeof Cloud;
  capabilities: string[];
}

const DEPLOYMENT_OPTIONS: DeploymentOption[] = [
  {
    id: 'cloud',
    name: 'Cloud-Hosted',
    kicker: 'Planned Architecture · Managed Control Plane',
    description:
      'Designed for teams adopting enterprise AI quickly who want streamlined setup for Safe Harbor and RAG Security Assessment.',
    icon: Cloud,
    capabilities: [
      'Unified access to Safe Harbor and RAG Security Assessment',
      'Streamlined onboarding for cloud-hosted AI applications',
      'Centralized policy configuration and evidence reporting',
      'Managed platform updates as new AI security threats emerge',
    ],
  },
  {
    id: 'full-on-prem',
    name: 'Full On-Premises',
    kicker: 'Planned Architecture · Complete Infrastructure Control',
    description:
      'Engineered for security-sensitive enterprises that require full deployment within their own environment and network boundaries.',
    featured: true,
    icon: Server,
    capabilities: [
      'Full deployment of both Safe Harbor and RAG Security Assessment',
      'Designed to operate without mandatory connectivity to Unbounds Cloud',
      'Prompts, retrieved documents, and reports remain in your environment',
      'Built to align with strict internal data-residency requirements',
    ],
  },
  {
    id: 'standalone-on-prem',
    name: 'Standalone Module On-Premises',
    kicker: 'Planned Architecture · Modular Self-Hosted',
    description:
      'Deploy either Safe Harbor or RAG Security Assessment independently on-premises when your team wants to start with one capability.',
    icon: Boxes,
    capabilities: [
      'Independent deployment of Safe Harbor or RAG Security Assessment',
      'Self-contained operation with no mandatory Unbounds Cloud dependency',
      'Focused footprint for dedicated security or AI engineering teams',
      'Expand to the complementary module whenever your roadmap is ready',
    ],
  },
];

export function DeploymentSection() {
  return (
    <section id="deployment" className="py-20 sm:py-28 bg-white scroll-mt-20">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        {/* Centered Header Matching Design Reference Comparison Section */}
        <div className="max-w-2xl mx-auto text-center mb-14 sm:mb-16">
          <p className="text-xs font-semibold text-[#3978D8] tracking-wide mb-3">
            Deployment Flexibility
          </p>
          <h2 className="text-[clamp(1.9rem,3.4vw,2.85rem)] leading-[1.14] tracking-[-0.02em] font-semibold text-[#0B1B48]">
            Architected for Cloud, On-Premises, and Standalone Control
          </h2>
          <p className="mt-4 text-[15px] sm:text-base leading-relaxed text-[#4F6080]">
            Enterprise AI security cannot follow a one-size-fits-all hosting
            model. Unbounds is being designed to support flexible deployment
            options that respect your infrastructure and governance boundaries.
          </p>
        </div>

        {/* 3 Structured Architecture Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {DEPLOYMENT_OPTIONS.map((option, idx) => {
            const Icon = option.icon;
            return (
              <motion.div
                key={option.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{
                  duration: 0.38,
                  delay: idx * 0.06,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`rounded-2xl p-6 sm:p-8 flex flex-col justify-between transition-colors ${
                  option.featured
                    ? 'bg-[#F1F6FF]/85 border-2 border-[#3978D8] shadow-[0_18px_40px_-18px_rgba(57,120,216,0.28)]'
                    : 'bg-white border border-[#3978D8]/16'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        option.featured
                          ? 'bg-[#3978D8] text-white'
                          : 'bg-[#F1F6FF] text-[#3978D8]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-medium text-[#3978D8]">
                      Planned
                    </span>
                  </div>

                  <p className="text-xs font-medium text-[#4F6080] mb-1.5">
                    {option.kicker}
                  </p>
                  <h3 className="text-xl font-semibold text-[#0B1B48]">
                    {option.name}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#4F6080]">
                    {option.description}
                  </p>

                  <div className="my-6 border-t border-[#3978D8]/12" />

                  <ul className="space-y-3">
                    {option.capabilities.map((cap) => (
                      <li
                        key={cap}
                        className="flex items-start gap-2.5 text-sm text-[#0B1B48]"
                      >
                        <span className="w-5 h-5 rounded-full bg-[#3978D8]/12 text-[#3978D8] flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3 h-3 stroke-[2.5]" />
                        </span>
                        <span className="leading-snug">{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 pt-2">
                  <a
                    href={loginUrl}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3978D8] ${
                      option.featured
                        ? 'bg-[#3978D8] hover:bg-[#2560BD] text-white'
                        : 'bg-[#F1F6FF] hover:bg-[#E2EEFF] text-[#0B1B48]'
                    }`}
                  >
                    <span>Login</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                </div>
              </motion.div>
            );
          })}
        </div>

        <p className="mt-8 text-center text-xs sm:text-sm text-[#4F6080] max-w-2xl mx-auto">
          Unbounds is currently in active pre-launch development. Deployment
          modes shown above represent planned architecture being built with
          informed by enterprise security requirements.
        </p>
      </div>
    </section>
  );
}
