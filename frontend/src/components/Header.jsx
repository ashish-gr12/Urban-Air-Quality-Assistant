export default function Header() {
  return (
    <header className="border-b border-slate-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">
            Winter smog assistant
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
            Winter Smog & Air Quality Assistant
          </h1>
        </div>
        <p className="hidden max-w-xs text-sm text-slate-600 sm:block">
          Live Indian air-quality guidance, grounded in your profile.
        </p>
      </div>
    </header>
  )
}