'use client'

import { useEffect, useRef, useState } from 'react'
import { CalendarDays, CarFront, ChevronDown, ChevronRight, ClipboardList, LogOut, Route, UserRound, X } from 'lucide-react'
import { motion } from 'motion/react'
import Image from 'next/image'
import Link from 'next/link'
import { signOut } from 'next-auth/react'
import { useDispatch, useSelector } from 'react-redux'
import axios from 'axios'
import useLiveRefresh from '@/hooks/useLiveRefresh'
import { setUserData } from '@/redux/userSlice'
import type { AppDispatch, RootState } from '@/redux/store'
import AuthModal from './AuthModal'

const homeLinks = [
  { href: '/#book-ride', label: 'Book a ride', desktopOnly: true },
  { href: '/#vehicles', label: 'Vehicles', desktopOnly: false },
  { href: '/#partner-with-movexa', label: 'Partner with us', desktopOnly: true },
]

const partnerLinks = [
  { href: '/partner/pending-requests', label: 'Pending requests', Icon: ClipboardList, showCount: true },
  { href: '/partner/bookings', label: 'Bookings', Icon: CalendarDays, showCount: false },
  { href: '/partner/active-ride', label: 'Active ride', Icon: Route, showCount: false },
]

const riderLinks = [
  { href: '/user/bookings', label: 'My bookings', Icon: CalendarDays, showCount: false },
  { href: '/partner/onboarding/vehicle', label: 'Become a partner', Icon: CarFront, showCount: false },
]

const accountRowClass = 'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-[#244336] transition-colors hover:bg-[#edf3e9] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#32604d] home-dark:text-home-text home-dark:hover:bg-home-control home-dark:focus-visible:outline-home-accent'

function Nav({ publicHome = false }: { publicHome?: boolean }) {
  const [authOpen, setAuthOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [signOutState, setSignOutState] = useState<'idle' | 'pending' | 'error'>('idle')
  const [pendingCount, setPendingCount] = useState(0)
  const profileControls = useRef<HTMLDivElement>(null)
  const mobileProfile = useRef<HTMLDivElement>(null)
  const profileTrigger = useRef<HTMLButtonElement>(null)
  const { userData } = useSelector((state: RootState) => state.user)
  const dispatch = useDispatch<AppDispatch>()
  const isPartner = userData?.role === 'partner'
  const initials = userData?.name.trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase() || '?'

  function closeProfile() {
    setProfileOpen(false)
    profileTrigger.current?.focus()
  }

  useEffect(() => {
    if (!profileOpen) return

    function closeOnOutsidePress(event: PointerEvent) {
      const target = event.target
      if (target instanceof Node && !profileControls.current?.contains(target) && !mobileProfile.current?.contains(target)) {
        setProfileOpen(false)
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') closeProfile()
    }

    document.addEventListener('pointerdown', closeOnOutsidePress)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePress)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [profileOpen])

  useLiveRefresh(['bookings'], async signal => {
    const { data } = await axios.get<number>('/api/partner/bookings/pending-requests-count', { signal })
    if (!signal.aborted) setPendingCount(data)
  }, { enabled: isPartner })

  async function handleLogOut() {
    setSignOutState('pending')
    try {
      await signOut({ redirect: false })
      dispatch(setUserData(null))
      setProfileOpen(false)
      setSignOutState('idle')
    } catch {
      setSignOutState('error')
    }
  }

  const accountPanel = userData && (
    <section aria-label="Account options" className="p-3 text-[#142a23] home-dark:text-home-text">
      <div className="mb-2 flex items-center gap-3 border-b border-[#e4ebe0] px-2 pt-2 pb-4 home-dark:border-home-line">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-[#e7efdc] text-sm font-bold text-[#254736] home-dark:bg-home-hover home-dark:text-home-accent">{initials}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" title={userData.name}>{userData.name}</p>
          <p className="text-sm text-[#53665c] capitalize home-dark:text-home-muted">{userData.role === 'user' ? 'Rider' : userData.role}</p>
        </div>
        <button type="button" aria-label="Close account menu" onClick={closeProfile} className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg text-[#53665c] hover:bg-[#edf3e9] focus-visible:outline-2 focus-visible:outline-[#32604d] home-dark:text-home-muted home-dark:hover:bg-home-control home-dark:focus-visible:outline-home-accent">
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <ul className="space-y-0.5">
        {(isPartner ? partnerLinks : riderLinks).map(({ href, label, Icon, showCount }) => (
          <li key={href}>
            <Link href={href} onClick={() => setProfileOpen(false)} className={accountRowClass}>
              <Icon size={18} aria-hidden="true" />
              {label}
              {showCount && <span className="rounded-full bg-[#e7efdc] px-2 py-0.5 text-xs font-semibold home-dark:bg-home-hover">{pendingCount}</span>}
              <ChevronRight size={16} aria-hidden="true" className="ml-auto text-[#53665c] home-dark:text-home-muted" />
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-2 border-t border-[#e4ebe0] pt-2 home-dark:border-home-line">
        <button type="button" onClick={handleLogOut} disabled={signOutState === 'pending'} className={`${accountRowClass} cursor-pointer disabled:cursor-wait disabled:opacity-60`}>
          <LogOut size={18} aria-hidden="true" />
          {signOutState === 'pending' ? 'Signing out…' : 'Sign out'}
        </button>
        {signOutState === 'error' && <p role="alert" className="px-3 text-sm text-red-700 home-dark:text-red-300">Could not sign out. Try again.</p>}
      </div>
    </section>
  )

  return (
    <>
      <motion.div
        role={publicHome ? 'navigation' : undefined}
        aria-label={publicHome ? 'Main navigation' : undefined}
        initial={publicHome ? false : { y: -60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className={publicHome
          ? 'sticky top-0 z-50 border-b border-home-line bg-home-header/75 text-home-text'
          : 'fixed top-3 left-1/2 z-50 w-[94%] -translate-x-1/2 rounded-full bg-[#0B0B0B] py-3 text-white shadow-[0_15px_50px_rgba(0,0,0,0.7)] md:w-[86%]'}
      >
        <div className={publicHome
          ? 'mx-auto flex min-h-[70px] max-w-7xl items-center justify-between gap-3 px-5 sm:gap-5 sm:px-9 lg:px-12'
          : 'mx-auto flex max-w-7xl items-center justify-between px-4 md:px-8'}>
          {publicHome ? (
            <Link href="/" aria-label="Movexa home" className="shrink-0 overflow-hidden rounded-lg bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-home-accent">
              <Image src="/movexa-logo.webp" alt="" width={108} height={55} className="h-auto w-[88px] sm:w-[108px]" priority />
            </Link>
          ) : (
            <Image src="/movexa-logo.webp" alt="MOVEXA" width={86} height={44} className="rounded-md" priority />
          )}

          {publicHome && (
            <div className="flex items-center gap-1 text-sm font-semibold text-home-muted sm:gap-3">
              {homeLinks.map(({ href, label, desktopOnly }) => (
                <Link key={href} href={href} className={`${desktopOnly ? 'hidden md:inline-flex' : 'inline-flex'} min-h-10 items-center rounded-lg px-2.5 transition-colors hover:bg-home-control hover:text-home-text focus-visible:outline-2 focus-visible:outline-home-accent`}>
                  {label}
                </Link>
              ))}
            </div>
          )}

          {!publicHome && isPartner && (
            <div className="hidden items-center gap-10 md:flex">
              <Link href="/" className="text-sm font-medium text-gray-300 transition hover:text-white">Home</Link>
              {partnerLinks.map(({ href, label, showCount }) => (
                <Link key={href} href={href} className="relative text-sm font-medium text-gray-300 capitalize transition hover:text-white">
                  {label}
                  {showCount && <span className="absolute -top-2 -right-5 flex size-6 items-center justify-center rounded-full bg-white text-xs font-bold text-black">{pendingCount}</span>}
                </Link>
              ))}
            </div>
          )}

          <div ref={profileControls} className="relative shrink-0">
            {userData ? (
              <button
                ref={profileTrigger}
                type="button"
                aria-label="Account menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen(open => !open)}
                className={publicHome
                  ? 'group inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-home-outline bg-home-panel px-1.5 pr-2.5 text-home-text transition-colors hover:bg-home-control focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-home-accent aria-expanded:border-home-accent aria-expanded:bg-home-control'
                  : 'grid size-11 cursor-pointer place-items-center rounded-full bg-white font-bold text-black focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white'}
              >
                {publicHome ? (
                  <>
                    <span className="grid size-8 place-items-center rounded-full bg-home-hover text-xs font-bold text-home-accent">{initials}</span>
                    <span className="hidden max-w-28 truncate pr-1 text-sm font-semibold lg:block">{userData.name}</span>
                    <ChevronDown size={16} aria-hidden="true" className="motion-safe:transition-transform group-aria-expanded:rotate-180" />
                  </>
                ) : initials.charAt(0)}
              </button>
            ) : (
              <button type="button" onClick={() => setAuthOpen(true)} className={publicHome
                ? 'inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-home-outline bg-home-control px-3 text-sm font-semibold text-home-text transition-colors hover:bg-home-hover active:bg-home-line focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-home-accent sm:gap-2 sm:px-4'
                : 'cursor-pointer rounded-full bg-white px-4 py-1.5 text-sm text-black'}>
                {publicHome && <UserRound size={16} aria-hidden="true" />}
                Login
              </button>
            )}

            {profileOpen && userData && (
              <div className="absolute top-full right-0 mt-2.5 hidden w-72 rounded-2xl border border-[#dbe6d8] bg-white shadow-xl md:block home-dark:border-home-line home-dark:bg-home-panel">
                {accountPanel}
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {profileOpen && userData && (
        <div className="fixed inset-0 z-[60] flex items-end bg-[#10251c]/40 md:hidden home-dark:bg-black/60">
          <div ref={mobileProfile} className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl border-t border-[#dbe6d8] bg-white px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-xl home-dark:border-home-line home-dark:bg-home-panel">
            {accountPanel}
          </div>
        </div>
      )}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  )
}

export default Nav
