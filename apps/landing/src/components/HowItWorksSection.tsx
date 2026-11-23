import {
  Activity,
  Bot,
  Database,
  FileCheck2,
  FileSearch,
  MessageSquare,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';

type WorkflowMode = 'safe-harbor' | 'rag-assessment';

interface WorkflowStep {
  number: string;
  title: string;
  description: string;
}

const WORKFLOW_CONTENT: Record<
  WorkflowMode,
  {
    subtitle: string;
    leftNodes: { label: string; icon: typeof Bot }[];
    centerLabel: string;
    centerSub: string;
    rightNodes: { label: string; icon: typeof Shield }[];
    steps: WorkflowStep[];
  }
> = {
  'safe-harbor': {
    subtitle:
      'Runtime protection and governance for enterprise chatbots, internal assistants, and LLM-powered workflows.',
    leftNodes: [
      { label: 'Enterprise Chatbots', icon: MessageSquare },
      { label: 'LLM Applications', icon: Bot },
      { label: 'Governance Policies', icon: SlidersHorizontal },
    ],
    centerLabel: 'Safe Harbor',
    centerSub: 'Protection & Policy Layer',
    rightNodes: [
      { label: 'Injection Defense', icon: Shield },
      { label: 'Security Monitoring', icon: Activity },
      { label: 'Enforced Responses', icon: FileCheck2 },
    ],
    steps: [
      {
        number: '01.',
        title: 'Connect your AI application',
        description:
          'Configure Safe Harbor alongside your enterprise LLM endpoints, assistants, or internal chat interfaces and define your organizational rules.',
      },
      {
        number: '02.',
        title: 'Protect interactions & enforce policies',
        description:
          'Evaluate incoming prompts for injection patterns and jailbreak attempts before untrusted instructions manipulate model behavior.',
      },
      {
        number: '03.',
        title: 'Monitor activity & maintain oversight',
        description:
          'Track suspicious AI interactions and policy triggers in one place so security teams maintain continuous visibility as adoption scales.',
      },
    ],
  },
  'rag-assessment': {
    subtitle:
      'Authorized security evaluation designed specifically for Retrieval-Augmented Generation pipelines and enterprise knowledge bases.',
    leftNodes: [
      { label: 'RAG Application', icon: Bot },
      { label: 'Knowledge Base', icon: Database },
      { label: 'Assessment Scope', icon: SlidersHorizontal },
    ],
    centerLabel: 'RAG Assessment',
    centerSub: 'Vulnerability Evaluation',
    rightNodes: [
      { label: 'Indirect Injection Tests', icon: FileSearch },
      { label: 'Poisoning Detection', icon: Shield },
      { label: 'Evidence Reports', icon: FileCheck2 },
    ],
    steps: [
      {
        number: '01.',
        title: 'Configure an authorized RAG target',
        description:
          'Specify the retrieval-augmented application, document workflows, and evaluation boundaries your security or AI team wants to assess.',
      },
      {
        number: '02.',
        title: 'Run targeted RAG security probes',
        description:
          'Test how the system handles indirect prompt injection, document poisoning, refusal induction, and opinion manipulation through retrieved content.',
      },
      {
        number: '03.',
        title: 'Review evidence-based findings',
        description:
          'Examine structured reports detailing observed application behavior, identified weaknesses, and supporting evidence to guide remediation.',
      },
    ],
  },
};

export function HowItWorksSection() {
  const [mode, setMode] = useState<WorkflowMode>('safe-harbor');
  const current = WORKFLOW_CONTENT[mode];

  return (
    <section
      id="how-it-works"
      className="py-20 sm:py-28 bg-[#F8FAFF] border-y border-[#3978D8]/10 scroll-mt-20"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        {/* Centered Editorial Header */}
        <div className="max-w-2xl mx-auto text-center mb-10 sm:mb-12">
          <p className="text-xs font-semibold text-[#3978D8] tracking-wide mb-3">
            How Unbounds Works
          </p>
          <h2 className="text-[clamp(1.9rem,3.4vw,2.85rem)] leading-[1.14] tracking-[-0.02em] font-semibold text-[#0B1B48]">
            Two Distinct Workflows Built for How AI Teams Operate
          </h2>
          <p className="mt-4 text-[15px] sm:text-base leading-relaxed text-[#4F6080]">
            Safe Harbor and RAG Security Assessment address separate security
            needs and run as independent workflows—use either one on its own or
            combine both.
          </p>
        </div>

        {/* Interactive Workflow Switcher Tabs (Faithful to Reference's Clean Tab Strip) */}
        <div className="flex justify-center mb-12">
          <div
            className="inline-flex items-center gap-1 p-1.5 bg-white border border-[#3978D8]/15 rounded-xl shadow-[0_2px_10px_rgba(11,27,72,0.04)]"
            role="tablist"
            aria-label="Select Unbounds module workflow"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'safe-harbor'}
              onClick={() => setMode('safe-harbor')}
              className={`px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 ${
                mode === 'safe-harbor'
                  ? 'bg-[#3978D8] text-white shadow-xs'
                  : 'text-[#4F6080] hover:text-[#0B1B48]'
              }`}
            >
              Safe Harbor Workflow
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'rag-assessment'}
              onClick={() => setMode('rag-assessment')}
              className={`px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 ${
                mode === 'rag-assessment'
                  ? 'bg-[#3978D8] text-white shadow-xs'
                  : 'text-[#4F6080] hover:text-[#0B1B48]'
              }`}
            >
              RAG Security Assessment
            </button>
          </div>
        </div>

        {/* Centerpiece Hub-and-Spoke Architecture Diagram (Inspired Directly by Design Reference) */}
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl bg-white border border-[#3978D8]/14 p-6 sm:p-10 mb-10"
        >
          <p className="text-center text-sm text-[#4F6080] max-w-xl mx-auto mb-8">
            {current.subtitle}
          </p>

          <div className="relative grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-6 lg:gap-4 items-center">
            {/* Left Input Nodes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
              {current.leftNodes.map((node) => {
                const Icon = node.icon;
                return (
                  <div
                    key={node.label}
                    className="flex items-center gap-3 px-4 py-3.5 rounded-xl bg-[#F1F6FF]/75 border border-[#3978D8]/14"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white border border-[#3978D8]/12 flex items-center justify-center text-[#3978D8] shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs sm:text-sm font-medium text-[#0B1B48]">
                      {node.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Center Unbounds Hub with Crisp Curved SVG Connectors */}
            <div className="flex items-center justify-center py-2 lg:py-0">
              <svg
                className="hidden lg:block w-24 h-44 text-[#3978D8]/35 shrink-0"
                viewBox="0 0 96 176"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M0 24 C48 24, 48 88, 96 88"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M0 88 L96 88"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M0 152 C48 152, 48 88, 96 88"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>

              <div className="relative px-7 py-6 rounded-2xl bg-gradient-to-br from-[#4486E8] via-[#3978D8] to-[#1D56B8] text-white text-center shadow-[0_18px_36px_-12px_rgba(57,120,216,0.45)] min-w-[200px]">
                <div className="w-11 h-11 rounded-xl bg-white/18 mx-auto mb-3 flex items-center justify-center">
                  {mode === 'safe-harbor' ? (
                    <Shield className="w-5 h-5 text-white" />
                  ) : (
                    <FileSearch className="w-5 h-5 text-white" />
                  )}
                </div>
                <p className="text-base font-semibold tracking-tight">
                  {current.centerLabel}
                </p>
                <p className="text-xs text-white/85 mt-0.5">
                  {current.centerSub}
                </p>
              </div>

              <svg
                className="hidden lg:block w-24 h-44 text-[#3978D8]/35 shrink-0"
                viewBox="0 0 96 176"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M0 88 C48 88, 48 24, 96 24"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M0 88 L96 88"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M0 88 C48 88, 48 152, 96 152"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            </div>

            {/* Right Outcome Nodes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
              {current.rightNodes.map((node) => {
                const Icon = node.icon;
                return (
                  <div
                    key={node.label}
                    className="flex items-center gap-3 px-4 py-3.5 rounded-xl bg-[#F1F6FF]/75 border border-[#3978D8]/14"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white border border-[#3978D8]/12 flex items-center justify-center text-[#3978D8] shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs sm:text-sm font-medium text-[#0B1B48]">
                      {node.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>

        {/* 3 Numbered Editorial Steps */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {current.steps.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl bg-white border border-[#3978D8]/12 p-6 sm:p-7"
            >
              <p className="text-sm font-mono font-semibold text-[#3978D8] mb-3 tabular-nums">
                {step.number}
              </p>
              <h3 className="text-lg font-semibold text-[#0B1B48]">
                {step.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4F6080]">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
