'use client'

import { ArrowRight, BadgeCheck, ReceiptText, Route } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import AuthModal from './AuthModal'
import HeroSection from './HeroSection'
import VehicleCategories from './VehicleCategories'

const benefits = [
  { title: 'Verified partners', description: 'Book with owners who complete Movexa’s verification process.', Icon: BadgeCheck },
  { title: 'Upfront fare estimates', description: 'Review the estimated fare before you book.', Icon: ReceiptText },
  { title: 'Live ride updates', description: 'Follow your trip from pickup to drop-off.', Icon: Route },
]

function PublicHome() {
  const [authOpen, setAuthOpen] = useState(false)
  const { status } = useSession()
  const router = useRouter()

  function continueTo(href: string) {
    if (status === 'authenticated') router.push(href)
    else setAuthOpen(true)
  }

  return (
    <main className="font-[family-name:var(--font-geist-sans)]">
      <HeroSection onContinue={continueTo} />
      <VehicleCategories onContinue={continueTo} />

      <section aria-labelledby="benefits-heading" className="border-y border-home-line bg-home-section/30">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-9 sm:py-16 lg:px-12">
          <h2 id="benefits-heading" className="text-3xl font-bold tracking-[-0.045em] sm:text-[2.65rem]">What to expect</h2>
          <ul className="mt-7 grid gap-5 md:grid-cols-3 md:gap-8">
            {benefits.map(({ title, description, Icon }) => (
              <li key={title} className="flex gap-4 border-t border-home-line pt-5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-home-control text-home-accent">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-home-muted">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="partner-with-movexa" aria-labelledby="partner-heading" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-12 sm:px-9 sm:py-16 lg:px-12">
        <div className="flex flex-col items-start gap-6 rounded-3xl border border-home-line bg-home-panel px-6 py-8 sm:px-10 sm:py-11 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 id="partner-heading" className="text-3xl font-bold tracking-[-0.045em] sm:text-[2.65rem]">Partner with Movexa</h2>
            <p className="mt-2 text-home-muted">List your vehicle and accept bookings through Movexa.</p>
          </div>
          <button type="button" onClick={() => continueTo('/partner/onboarding/vehicle')} className="group inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-home-accent px-5 text-sm font-semibold text-home-on-accent transition-colors hover:bg-home-accent-hover active:bg-home-accent-active focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-home-accent">
            Become a partner <ArrowRight size={17} aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
          </button>
        </div>
      </section>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </main>
  )
}

export default PublicHome
