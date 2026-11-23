import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loginUrl } from '../lib/auth';

export function Footer() {
  const location = useLocation();
  const navigate = useNavigate();

  const handleAnchor = (hash: string) => {
    if (location.pathname !== '/') {
      navigate(`/${hash}`);
      return;
    }
    const target = document.querySelector(hash);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <footer className="bg-white border-t border-[#3978D8]/12">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-14 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12">
          {/* Brand Column */}
          <div className="md:col-span-5">
            <Link
              to="/"
              aria-label="Unbounds Home"
              className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3978D8] rounded"
            >
              <img
                src="/assets/unbounds-logo-original-color.png"
                alt="Unbounds"
                className="h-7 w-auto object-contain mix-blend-multiply select-none"
                referrerPolicy="no-referrer"
              />
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-[#4F6080] max-w-sm">
              Enterprise AI security platform designed to help organizations
              secure AI interactions, enforce governance policies, and assess
              RAG application vulnerabilities.
            </p>
          </div>

          {/* Navigation Columns */}
          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            <div>
              <h3 className="text-xs font-semibold text-[#0B1B48] tracking-wide mb-3.5">
                Platform
              </h3>
              <ul className="space-y-2.5 text-sm text-[#4F6080]">
                <li>
                  <button
                    type="button"
                    onClick={() => handleAnchor('#problem')}
                    className="hover:text-[#0B1B48] transition-colors"
                  >
                    Why Unbounds
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleAnchor('#solutions')}
                    className="hover:text-[#0B1B48] transition-colors"
                  >
                    Safe Harbor
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleAnchor('#solutions')}
                    className="hover:text-[#0B1B48] transition-colors"
                  >
                    RAG Security Assessment
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleAnchor('#how-it-works')}
                    className="hover:text-[#0B1B48] transition-colors"
                  >
                    How It Works
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#0B1B48] tracking-wide mb-3.5">
                Architecture
              </h3>
              <ul className="space-y-2.5 text-sm text-[#4F6080]">
                <li>
                  <button
                    type="button"
                    onClick={() => handleAnchor('#deployment')}
                    className="hover:text-[#0B1B48] transition-colors"
                  >
                    Cloud Deployment
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleAnchor('#deployment')}
                    className="hover:text-[#0B1B48] transition-colors"
                  >
                    On-Premises
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleAnchor('#deployment')}
                    className="hover:text-[#0B1B48] transition-colors"
                  >
                    Standalone Modules
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleAnchor('#faq')}
                    className="hover:text-[#0B1B48] transition-colors"
                  >
                    FAQ
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#0B1B48] tracking-wide mb-3.5">
                Account
              </h3>
              <ul className="space-y-2.5 text-sm text-[#4F6080]">
                <li>
                  <a
                    href={loginUrl}
                    className="font-medium text-[#3978D8] hover:text-[#2560BD] transition-colors"
                  >
                    Login
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Quiet Copyright Bar */}
        <div className="pt-6 border-t border-[#3978D8]/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#4F6080]">
          <p>&copy; {new Date().getFullYear()} Unbounds. All rights reserved.</p>
          <p>Enterprise AI security and governance</p>
        </div>
      </div>
    </footer>
  );
}
