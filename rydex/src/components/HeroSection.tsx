import Image from 'next/image'
import { ArrowDownUp, ArrowRight, CircleDot, MapPin } from 'lucide-react'
import { useState, type FormEvent } from 'react'

const routeFields = [
  { key: 'pickup', label: 'Pickup location', placeholder: 'Enter pickup location', Icon: CircleDot },
  { key: 'drop', label: 'Drop-off location', placeholder: 'Enter drop-off location', Icon: MapPin },
] as const

function HeroSection({ onContinue }: { onContinue: (href: string) => void }) {
  const [route, setRoute] = useState({ pickup: '', drop: '' })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const pickup = route.pickup.trim()
    const drop = route.drop.trim()
    onContinue(`/user/book?${new URLSearchParams({ pickup, drop })}`)
  }

  return (
    <section id="book-ride" aria-labelledby="home-heading" className="scroll-mt-24 border-b border-home-line">
      <div className="mx-auto grid max-w-7xl items-center gap-9 px-5 py-10 sm:px-9 sm:py-14 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)] lg:gap-14 lg:px-12 lg:py-16">
        <div className="min-w-0">
          <h1 id="home-heading" className="text-[clamp(2.6rem,5.4vw,4.65rem)] leading-[0.99] font-bold tracking-[-0.069em]">
            The right ride.<br />Ready to go.
          </h1>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-home-muted sm:text-lg">
            Book bikes, cars and cargo vehicles for everyday trips and bigger moves.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 grid max-w-md gap-2.5">
            <div className="relative rounded-2xl border border-home-outline bg-home-panel pr-15">
              <div className="grid divide-y divide-home-line">
                {routeFields.map(({ key, label, placeholder, Icon }) => (
                  <label key={key} className="flex min-h-16 items-center gap-3 rounded-xl px-4 py-2 focus-within:ring-2 focus-within:ring-home-accent focus-within:ring-inset">
                    <Icon size={19} aria-hidden="true" className="shrink-0 text-home-accent" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-home-text">{label}</span>
                      <input
                        name={key}
                        value={route[key]}
                        onChange={event => {
                          const value = event.currentTarget.value
                          setRoute(current => ({ ...current, [key]: value }))
                        }}
                        required
                        pattern={'.*\\S.*'}
                        maxLength={240}
                        placeholder={placeholder}
                        className="block w-full text-base text-home-text outline-none placeholder:text-home-muted sm:text-sm"
                      />
                    </span>
                  </label>
                ))}
              </div>
              <button
                type="button"
                aria-label="Swap pickup and drop-off"
                title="Swap pickup and drop-off"
                disabled={!route.pickup && !route.drop}
                onClick={() => setRoute(({ pickup, drop }) => ({ pickup: drop, drop: pickup }))}
                className="absolute top-1/2 right-2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-xl bg-home-control text-home-text transition-colors hover:bg-home-hover active:bg-home-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-home-accent disabled:cursor-default disabled:bg-home-section disabled:text-home-outline"
              >
                <ArrowDownUp size={18} aria-hidden="true" />
              </button>
            </div>
            <button type="submit" className="group mt-1 grid min-h-14 cursor-pointer grid-cols-[1fr_auto_1fr] items-center rounded-xl bg-home-accent px-4 font-semibold text-home-on-accent transition-colors hover:bg-home-accent-hover active:bg-home-accent-active focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-home-accent">
              <span className="col-start-2">Book a ride</span>
              <ArrowRight size={20} aria-hidden="true" className="justify-self-end motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
            </button>
          </form>
        </div>

        <div className="relative aspect-[1.54] overflow-hidden rounded-3xl bg-home-panel ring-1 ring-home-line sm:rounded-[2rem]">
          <Image
            src="/movexa-ride-hero.webp"
            alt="Movexa motorcycle, auto rickshaw and cab with their drivers on a city road"
            fill
            preload
            sizes="(min-width: 1280px) 643px, (min-width: 1024px) 52vw, 94vw"
            className="object-contain"
          />
        </div>
      </div>
    </section>
  )
}

export default HeroSection
