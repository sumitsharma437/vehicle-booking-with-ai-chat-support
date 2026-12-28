'use client'
import axios from 'axios'
import { CheckCircle2, Clock, LogOut, Truck, User, Users, Video, XCircle } from 'lucide-react'
import Image from 'next/image'
import { useState, type ComponentProps } from 'react'
import { signOut } from 'next-auth/react'
import Kpi from './Kpi'
import TabButton from './TabButton'
import { AnimatePresence } from 'motion/react'
import { motion } from "motion/react"
import ContentList from './ContentList'
import AdminEarning from './AdminEarning'
import useLiveRefresh from '@/hooks/useLiveRefresh'
import LiveStatus from './LiveStatus'
type Stats = {
  totalApprovedPartners: number
  totalPartners: number
  totalPendingPartners: number
  totalRejectedPartners: number
}

type Tab = "partner" | "kyc" | "vehicle"
type ReviewList = ComponentProps<typeof ContentList>["data"]
function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>("partner")
  const [partnerReviews, setPartnerReviews] = useState<ReviewList>([])
  const [pendingkyc, setPendingkyc] = useState<ReviewList>([])
  const [vehicleReviews, setVehicleReviews] = useState<ReviewList>([])
  useLiveRefresh(["admin"], async signal => {
    const [dashboard, kyc] = await Promise.allSettled([
      axios.get<{ stats: Stats; pendingPartnersReviews: ReviewList; pendingVehicles: ReviewList }>("/api/admin/dashboard", { signal }),
      axios.get<ReviewList>("/api/admin/video-kyc/pending", { signal }),
    ])
    if (signal.aborted) return
    if (dashboard.status === "fulfilled") {
      const { data } = dashboard.value
      setStats(data.stats)
      setPartnerReviews(data.pendingPartnersReviews)
      setVehicleReviews(data.pendingVehicles)
    }
    if (kyc.status === "fulfilled") setPendingkyc(kyc.value.data)
  })
  return (
    <div className='min-h-screen'>
      <div className='sticky top-0 z-40 border-b border-home-line bg-home-header/70 text-home-text backdrop-blur-lg'>
        <div className='max-w-7xl mx-auto h-16 px-6 flex items-center justify-between'>
          <div className='flex items-center gap-3'>
            <Image src="/movexa-logo.webp" alt="MOVEXA" width={86} height={44} className="rounded-md" priority />

          </div>

          <div className='flex items-center gap-3'>
            <LiveStatus />
            <span className='hidden items-center gap-2 text-xs px-3 py-1.5 rounded-full bg-black text-white sm:flex'>
              <User size={14} /> Admin Dashboard
            </span>
            <button type="button" className="rounded-xl border border-home-outline bg-home-panel p-2.5 text-home-text hover:bg-home-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-home-accent" aria-label="Sign out" onClick={() => signOut({ redirectTo: "/" })}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </div>
      <main className='max-w-7xl mx-auto px-6 py-12 space-y-16'>
        <div className='grid grid-cols-2 sm:grid-cols-4 gap-6'>
          <Kpi label="Total Partners" value={stats?.totalPartners} icon={<Users />} variant={"totalPartners"} />
          <Kpi label="Approved Partners" value={stats?.totalApprovedPartners} icon={<CheckCircle2 />} variant={"approved"} />
          <Kpi label="Pending Partners" value={stats?.totalPendingPartners} icon={<Clock />} variant={"pending"} />
          <Kpi label="Rejected Partners" value={stats?.totalRejectedPartners} icon={<XCircle />} variant={"rejected"} />
        </div>


        <div className='bg-white rounded-2xl p-2 shadow-lg border border-gray-100 flex flex-wrap gap-2'>
          <TabButton
            active={activeTab == "partner"}
            count={partnerReviews?.length ?? 0}
            icon={<Users size={15} />}
            onClick={() => setActiveTab("partner")}
          >
            Pending Partner Reviews
          </TabButton>

          <TabButton
            active={activeTab == "kyc"}
            count={pendingkyc?.length ?? 0}
            icon={<Video size={15} />}
            onClick={() => setActiveTab("kyc")}
          >
            Pending Video KYC
          </TabButton>

          <TabButton
            active={activeTab == "vehicle"}
            count={vehicleReviews?.length ?? 0}
            icon={<Truck size={15} />}
            onClick={() => setActiveTab("vehicle")}
          >
            Pending Vehicle Reviews
          </TabButton>
        </div>
        <AnimatePresence mode='wait'>
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-3"
          >
{activeTab=="partner"&& <ContentList data={partnerReviews ?? []} type={"partner"}/>}
{activeTab=="kyc"&& <ContentList data={pendingkyc ?? []} type={"kyc"}/>}
{activeTab=="vehicle"&& <ContentList data={vehicleReviews ?? []} type={"vehicle"}/>}
          </motion.div>
        </AnimatePresence>

      <AdminEarning/>

      </main>


    </div>
  )
}

export default AdminDashboard
