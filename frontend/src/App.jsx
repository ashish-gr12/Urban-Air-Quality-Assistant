import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import PlaceholderPanel from './components/PlaceholderPanel.jsx'

const panels = [
  {
    title: 'Your profile',
    description: 'The intake form arrives in the next phase.',
    points: ['City and coordinates', 'Lifestyle persona', 'Cooking fuel and purifier access'],
  },
  {
    title: 'Live air quality',
    description: 'The AQI banner and advice arrive in the next phase.',
    points: ['PM2.5 and CPCB NAQI', 'Provider and timestamp', 'Personalized recommendations'],
  },
  {
    title: 'Daily plan',
    description: 'Routine swaps and impact notes arrive in the next phase.',
    points: ['Morning, midday, and evening', 'Smog-safe substitutions', 'Exposure justifications'],
  },
]

export default function AppShell() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <section className="mb-8 rounded-3xl bg-gradient-to-br from-sky-700 to-sky-500 px-6 py-10 text-white shadow-lg sm:px-10">
          <p className="text-sm font-medium text-sky-100">Frontend scaffold</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
            Prepare for winter smog with personalized, smog-safe daily guidance.
          </h2>
          <p className="mt-4 max-w-2xl text-base leading-7 text-sky-50">
            This shell is ready for the intake form, live AQI banner, and routine planner.
          </p>
        </section>

        <div className="grid gap-5 lg:grid-cols-3">
          {panels.map((panel) => (
            <PlaceholderPanel key={panel.title} {...panel} />
          ))}
        </div>
      </main>
      <Footer />
    </div>
  )
}