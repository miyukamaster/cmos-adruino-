interface NavbarProps {
  onStartDemo: () => void;
}

export function Navbar({ onStartDemo }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 bg-white/92 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          光感小工坊
        </a>

        <nav
          aria-label="主导航"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="#pipeline"
            className="hover:text-[#0284C7] transition-colors whitespace-nowrap shrink-0"
          >
            总原理
          </a>
          <a
            href="#components"
            className="hover:text-[#0284C7] transition-colors whitespace-nowrap shrink-0"
          >
            零件秘密
          </a>
          <a
            href="#touchpad"
            className="hover:text-[#0284C7] transition-colors whitespace-nowrap shrink-0"
          >
            触控板试玩
          </a>
          <a
            href="#mikutap"
            className="hover:text-[#0284C7] transition-colors whitespace-nowrap shrink-0"
          >
            音画乐器
          </a>
        </nav>

        <button
          type="button"
          onClick={onStartDemo}
          className="px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          开始演示
        </button>
      </div>
    </header>
  );
}
