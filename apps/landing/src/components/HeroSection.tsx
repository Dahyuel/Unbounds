import { motion, useScroll, useTransform } from 'motion/react';

export function HeroSection() {
  const { scrollYProgress } = useScroll();
  const cloudY = useTransform(scrollYProgress, [0, 0.2], [0, 170]);
  const scrollToSolutions = () => {
    document.querySelector('#solutions')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section className="hero-sky relative isolate overflow-hidden">
      <picture className="absolute inset-0 -z-20 block h-full w-full" aria-hidden="true">
        <source media="(max-width: 639px)" srcSet="/assets/hero-sky-mobile.png" />
        <img src="/assets/hero-sky.png" alt="" className="h-full w-full object-cover" />
      </picture>
      <div className="hero-sky-wash absolute inset-0 -z-10" aria-hidden="true" />
      <motion.div
        aria-hidden="true"
        className="hero-cloud-drift pointer-events-none absolute inset-0 -z-10"
        style={{ y: cloudY }}
      >
        <picture className="hero-cloud-picture block h-full w-full">
          <source media="(max-width: 639px)" srcSet="/assets/hero-clouds-mobile.png" />
          <img src="/assets/hero-clouds.png" alt="" className="h-full w-full object-cover" />
        </picture>
      </motion.div>

      <div className="relative mx-auto max-w-[1200px] px-5 pb-10 pt-24 text-center sm:px-8 sm:pb-12 sm:pt-24 lg:pt-28">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto max-w-4xl"
        >
          <h1 className="text-balance text-[clamp(2.6rem,6vw,5rem)] font-semibold leading-[1.04] tracking-[-0.045em] text-white drop-shadow-sm">
            Secure AI. Without <span className="font-editorial-italic font-medium">boundaries.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">
            Protect AI interactions, assess RAG vulnerabilities, and bring clear security governance to every model and assistant.
          </p>
          <div className="mt-8 flex justify-center">
            <button type="button" onClick={scrollToSolutions} className="rounded-full border border-white/80 bg-white/90 px-7 py-3.5 text-sm font-semibold text-[#173B70] shadow-lg shadow-blue-950/15 backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              Explore the platform
            </button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
          className="hero-device mx-auto mt-10 mb-[-45px] h-[260px] w-full max-w-[1040px] overflow-hidden rounded-t-[28px] rounded-b-none border-[5px] border-b-0 border-[#10294C] bg-[#10294C] p-1.5 pb-0 shadow-[0_35px_90px_rgba(9,34,71,0.3)] sm:mt-[50px] sm:mb-[-65px] sm:h-[390px] sm:rounded-t-[34px] sm:border-[7px] sm:border-b-0 sm:p-2 sm:pb-0 lg:mt-[70px] lg:mb-[-85px] lg:h-[480px]"
          aria-label="Product screenshot placeholder"
        >
          <div className="flex h-full items-center justify-center rounded-t-[20px] rounded-b-none border border-white/15 bg-white/95 sm:rounded-t-[25px]">
            <div className="text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#3978D8]">
                <span className="h-3 w-3 rounded-full bg-current" />
              </div>
              <p className="text-sm font-medium text-[#73839D]">Product preview</p>
              <p className="mt-1 text-xs text-[#A0AEC0]">Screenshot coming soon</p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
