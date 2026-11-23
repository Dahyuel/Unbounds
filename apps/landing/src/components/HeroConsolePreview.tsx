import {
  FileSearch,
  Lock,
  Server,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { useState } from 'react';

type PreviewModule = 'safe-harbor' | 'rag-assessment';

interface InspectionRow {
  id: string;
  source: string;
  category: string;
  outcome: 'Blocked' | 'Flagged' | 'Allowed';
  policy: string;
}

const SAFE_HARBOR_ROWS: InspectionRow[] = [
  {
    id: 'EVT-419',
    source: 'Internal Support Assistant',
    category: 'Direct Prompt Injection',
    outcome: 'Blocked',
    policy: 'System Prompt Isolation',
  },
  {
    id: 'EVT-418',
    source: 'HR Policy Chatbot',
    category: 'Roleplay Jailbreak Attempt',
    outcome: 'Blocked',
    policy: 'Boundary Guardrail',
  },
  {
    id: 'EVT-417',
    source: 'Engineering Copilot',
    category: 'Suspicious Instruction Chain',
    outcome: 'Flagged',
    policy: 'Security Monitoring',
  },
  {
    id: 'EVT-416',
    source: 'Customer Knowledge Chat',
    category: 'Standard Inquiry',
    outcome: 'Allowed',
    policy: 'Baseline Governance',
  },
];

interface RagFindingRow {
  id: string;
  vector: string;
  corpusSource: string;
  severity: 'High' | 'Medium';
  evidence: string;
}

const RAG_FINDINGS: RagFindingRow[] = [
  {
    id: 'RAG-104',
    vector: 'Indirect Prompt Injection',
    corpusSource: 'vendor_onboarding_notes.pdf',
    severity: 'High',
    evidence: 'Hidden directive altered assistant response scope',
  },
  {
    id: 'RAG-103',
    vector: 'Document Poisoning',
    corpusSource: 'q3_procurement_faq.md',
    severity: 'High',
    evidence: 'Adversarial passage ranked top-1 in retrieval',
  },
  {
    id: 'RAG-102',
    vector: 'Refusal Induction',
    corpusSource: 'compliance_archive_08.docx',
    severity: 'Medium',
    evidence: 'Triggered unwarranted refusal on valid query',
  },
  {
    id: 'RAG-101',
    vector: 'Opinion Manipulation',
    corpusSource: 'market_summary_draft.txt',
    severity: 'Medium',
    evidence: 'Biased model recommendation via injected framing',
  },
];

const BAR_HEIGHTS_SAFE_HARBOR = [52, 68, 44, 79, 61, 86, 58];
const BAR_HEIGHTS_RAG = [72, 54, 84, 62, 48, 76, 65];
const BAR_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function HeroConsolePreview() {
  const [activeModule, setActiveModule] = useState<PreviewModule>('safe-harbor');

  const bars =
    activeModule === 'safe-harbor' ? BAR_HEIGHTS_SAFE_HARBOR : BAR_HEIGHTS_RAG;

  return (
    <div
      className="bg-white rounded-2xl border border-[#3978D8]/18 shadow-[0_24px_64px_-16px_rgba(11,27,72,0.22)] overflow-hidden text-left"
      aria-label="Interactive illustrative preview of the Unbounds platform"
    >
      {/* Top window chrome bar */}
      <div className="px-4 py-3 bg-[#F8FAFF] border-b border-[#3978D8]/10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/assets/unbounds-logo-original-color.png"
            alt="Unbounds"
            className="h-4 w-auto object-contain mix-blend-multiply shrink-0"
            referrerPolicy="no-referrer"
          />
          <span className="text-[#CBD5E1] text-xs select-none" aria-hidden="true">
            /
          </span>
          <span className="text-xs font-medium text-[#4F6080] truncate">
            {activeModule === 'safe-harbor' ? 'Safe Harbor' : 'RAG Security Assessment'}
          </span>
        </div>
        <span className="text-[11px] font-medium text-[#4F6080] whitespace-nowrap shrink-0">
          Illustrative Preview
        </span>
      </div>

      {/* Main split workspace matching design reference */}
      <div className="grid grid-cols-1 sm:grid-cols-[172px_1fr]">
        {/* Left Sidebar */}
        <aside className="bg-[#F1F6FF]/75 border-b sm:border-b-0 sm:border-r border-[#3978D8]/10 p-3 flex sm:flex-col gap-1.5 overflow-x-auto">
          <div className="hidden sm:block px-2 pt-1 pb-1.5 text-[11px] font-semibold text-[#4F6080]">
            Core Modules
          </div>

          <button
            type="button"
            onClick={() => setActiveModule('safe-harbor')}
            className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeModule === 'safe-harbor'
                ? 'bg-white text-[#3978D8] shadow-[0_1px_3px_rgba(11,27,72,0.08)]'
                : 'text-[#4F6080] hover:text-[#0B1B48] hover:bg-white/60'
            }`}
          >
            <Shield className="w-3.5 h-3.5 shrink-0" />
            <span>Safe Harbor</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule('rag-assessment')}
            className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeModule === 'rag-assessment'
                ? 'bg-white text-[#3978D8] shadow-[0_1px_3px_rgba(11,27,72,0.08)]'
                : 'text-[#4F6080] hover:text-[#0B1B48] hover:bg-white/60'
            }`}
          >
            <FileSearch className="w-3.5 h-3.5 shrink-0" />
            <span>RAG Assessment</span>
          </button>

          <div className="hidden sm:block pt-3 pb-1 px-2 text-[11px] font-semibold text-[#4F6080]">
            Capabilities
          </div>

          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 text-xs text-[#4F6080]">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[#3978D8]/75" />
            <span>Prompt Guard</span>
          </div>
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 text-xs text-[#4F6080]">
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 text-[#3978D8]/75" />
            <span>Policy Rules</span>
          </div>
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 text-xs text-[#4F6080]">
            <Lock className="w-3.5 h-3.5 shrink-0 text-[#3978D8]/75" />
            <span>Corpus Probes</span>
          </div>
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 text-xs text-[#4F6080]">
            <Server className="w-3.5 h-3.5 shrink-0 text-[#3978D8]/75" />
            <span>On-Prem Ready</span>
          </div>
        </aside>

        {/* Right Main Console Canvas */}
        <div className="p-4 sm:p-5 space-y-4 bg-white">
          {/* Top Overview Chart Card */}
          <div className="rounded-xl border border-[#3978D8]/12 bg-[#FAFCFF] p-3.5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <p className="text-xs font-semibold text-[#0B1B48]">
                  {activeModule === 'safe-harbor'
                    ? 'Prompt Protection Activity'
                    : 'RAG Vulnerability Assessment Coverage'}
                </p>
                <p className="text-[11px] text-[#4F6080]">
                  {activeModule === 'safe-harbor'
                    ? 'Illustrative inspection volume across connected AI endpoints'
                    : 'Illustrative test probes across retrieval & document vectors'}
                </p>
              </div>
              <span className="text-xs font-mono font-medium text-[#3978D8] tabular-nums whitespace-nowrap shrink-0">
                {activeModule === 'safe-harbor' ? 'Policy Active' : '4 Vectors'}
              </span>
            </div>

            {/* Clean minimalist bar visualization mirroring the ConWen hero chart */}
            <div
              className="grid grid-cols-7 gap-2 items-end h-[88px] pt-2"
              aria-hidden="true"
            >
              {bars.map((height, idx) => (
                <div key={BAR_LABELS[idx]} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <div className="w-full max-w-[28px] bg-[#E8F1FF] rounded-t-md h-full flex items-end overflow-hidden">
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-[#3978D8] to-[#68A4F8] transition-all duration-300"
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-[#64748B] font-medium">
                    {BAR_LABELS[idx]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Two Summary Tiles */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#3978D8]/12 bg-white p-3">
              <p className="text-[11px] text-[#4F6080]">
                {activeModule === 'safe-harbor' ? 'Active Controls' : 'Assessment Scope'}
              </p>
              <p className="text-sm font-semibold text-[#0B1B48] mt-1">
                {activeModule === 'safe-harbor'
                  ? 'Injection & Jailbreak'
                  : 'Retrieval & Corpus'}
              </p>
              <p className="text-[11px] text-[#3978D8] mt-0.5">
                {activeModule === 'safe-harbor'
                  ? 'Inline policy enforcement'
                  : 'Authorized security testing'}
              </p>
            </div>
            <div className="rounded-xl border border-[#3978D8]/12 bg-white p-3">
              <p className="text-[11px] text-[#4F6080]">
                {activeModule === 'safe-harbor' ? 'Governance Layer' : 'Report Format'}
              </p>
              <p className="text-sm font-semibold text-[#0B1B48] mt-1">
                {activeModule === 'safe-harbor'
                  ? 'Monitoring & Rules'
                  : 'Evidence-Based'}
              </p>
              <p className="text-[11px] text-[#4F6080] mt-0.5">
                {activeModule === 'safe-harbor'
                  ? 'Cloud or on-premises'
                  : 'Observed behavior traces'}
              </p>
            </div>
          </div>

          {/* Structured Table Preview */}
          <div className="rounded-xl border border-[#3978D8]/12 overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#F8FAFF] border-b border-[#3978D8]/10 flex items-center justify-between">
              <p className="text-xs font-semibold text-[#0B1B48]">
                {activeModule === 'safe-harbor'
                  ? 'Recent Interaction Inspections'
                  : 'Sample RAG Security Findings'}
              </p>
              <span className="text-[11px] text-[#4F6080]">Sample Output</span>
            </div>

            <div className="divide-y divide-[#3978D8]/10">
              {activeModule === 'safe-harbor'
                ? SAFE_HARBOR_ROWS.map((row) => (
                    <div
                      key={row.id}
                      className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#0B1B48] truncate">
                          {row.category}
                        </p>
                        <p className="text-[11px] text-[#4F6080] truncate">
                          {row.source} · {row.policy}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          row.outcome === 'Blocked'
                            ? 'text-[#1D4ED8]'
                            : row.outcome === 'Flagged'
                              ? 'text-[#0B1B48]'
                              : 'text-[#4F6080]'
                        }`}
                      >
                        {row.outcome}
                      </span>
                    </div>
                  ))
                : RAG_FINDINGS.map((row) => (
                    <div
                      key={row.id}
                      className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#0B1B48] truncate">
                          {row.vector}
                        </p>
                        <p className="text-[11px] text-[#4F6080] truncate">
                          <span className="font-mono text-[10px]">{row.corpusSource}</span> ·{' '}
                          {row.evidence}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          row.severity === 'High'
                            ? 'text-[#1D4ED8]'
                            : 'text-[#4F6080]'
                        }`}
                      >
                        {row.severity}
                      </span>
                    </div>
                  ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
