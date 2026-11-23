import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loginUrl } from '../lib/auth';

const NAV_LINKS = [
  { label: 'Platform', hash: '#problem' },
  { label: 'Solutions', hash: '#solutions' },
  { label: 'How it works', hash: '#how-it-works' },
  { label: 'FAQ', hash: '#faq' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDarkSection, setIsDarkSection] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.pathname !== '/') {
      setIsDarkSection(true);
      return;
    }

    const sections = Array.from(document.querySelectorAll<HTMLElement>('main > section'));
    const updateTheme = () => {
      const markerY = 54;
      const section = sections.find((candidate) => {
        const rect = candidate.getBoundingClientRect();
        return rect.top <= markerY && rect.bottom > markerY;
      });
      setIsDarkSection(section?.dataset.navTheme === 'dark' || section?.classList.contains('hero-sky') === true);
    };

    updateTheme();
    window.addEventListener('scroll', updateTheme, { passive: true });
    window.addEventListener('resize', updateTheme);
    return () => {
      window.removeEventListener('scroll', updateTheme);
      window.removeEventListener('resize', updateTheme);
    };
  }, [location.pathname]);

  const handleSectionNav = (hash: string) => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate(`/${hash}`);
      return;
    }
    document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const theme = isDarkSection
    ? 'bg-[#124A91]/55 text-white shadow-[0_8px_32px_rgba(7,24,53,0.2)] border border-white/25 backdrop-blur-xl backdrop-saturate-150'
    : 'bg-white/72 text-[#17365F] shadow-[0_8px_32px_rgba(35,91,152,0.14)] border border-white/80 backdrop-blur-xl backdrop-saturate-150';
  const linkTone = isDarkSection ? 'text-white/90 hover:text-white' : 'text-[#526B8B] hover:text-[#17365F]';

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-50 px-4 sm:top-4 sm:px-6">
      <div className={`pointer-events-auto mx-auto flex h-[58px] max-w-[1120px] items-center justify-between gap-5 rounded-2xl px-4 transition-colors duration-500 sm:h-16 sm:px-6 ${theme}`}>
        <Link to="/" aria-label="Unbounds home" onClick={() => setMobileOpen(false)} className="inline-flex shrink-0 items-center rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#76B6FF]">
          <img src={isDarkSection ? '/assets/unbounds-logo-original-white.png' : '/assets/unbounds-logo-original-color.png'} alt="Unbounds" className="h-7 w-auto select-none object-contain sm:h-8" />
        </Link>

        <nav aria-label="Primary navigation" className={`hidden items-center gap-6 text-sm font-semibold lg:flex ${linkTone}`}>
          {NAV_LINKS.map((item) => (
            <button key={item.hash} type="button" onClick={() => handleSectionNav(item.hash)} className="whitespace-nowrap transition-colors">{item.label}</button>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          <a href={loginUrl} className={`hidden rounded-full border px-5 py-2.5 text-sm font-semibold shadow-sm transition lg:inline-flex ${isDarkSection ? 'border-white/80 bg-white/90 text-[#173B70] hover:bg-white' : 'border-[#2560BD] bg-[#2560BD] text-white hover:border-[#174F91] hover:bg-[#174F91]'}`}>Login</a>
          <button type="button" aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)} className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition lg:hidden ${isDarkSection ? 'text-white hover:bg-white/10' : 'text-[#17365F] hover:bg-[#EAF3FF]'}`}>
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className={`pointer-events-auto mx-auto mt-2 max-w-[1120px] space-y-1 rounded-2xl border p-3 shadow-xl backdrop-blur-xl backdrop-saturate-150 lg:hidden ${isDarkSection ? 'border-white/25 bg-[#124A91]/60 text-white' : 'border-white/70 bg-white/55 text-[#17365F]'}`}>
          {NAV_LINKS.map((item) => (
            <button key={item.hash} type="button" onClick={() => handleSectionNav(item.hash)} className="block w-full rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-black/5">{item.label}</button>
          ))}
          <a href={loginUrl} onClick={() => setMobileOpen(false)} className={`block rounded-xl border px-3 py-3 text-center text-sm font-semibold ${isDarkSection ? 'border-white/80 bg-white/90 text-[#173B70] hover:bg-white' : 'border-[#2560BD] bg-[#2560BD] text-white hover:border-[#174F91] hover:bg-[#174F91]'}`}>Login</a>
        </div>
      )}
    </header>
  );
}


