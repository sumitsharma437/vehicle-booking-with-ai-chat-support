'use client'
import { RootState } from '@/redux/store';
import { useState } from 'react'
import { useSelector } from 'react-redux';
import { motion } from "motion/react"
import { ArrowRight, Check, Clock, Lock, Video } from 'lucide-react';
import { useRouter } from 'next/navigation';
import RejectionCard from './RejectionCard';
import StatusCard from './StatusCard';
import ActionCard from './ActionCard';
import axios from 'axios';
import PricingModal from './PricingModal';
import { IVehicle } from '@/models/vehicle.model';
import PartnerEarning from './PartnerEarning';
import usePartnerKycStatus from '@/hooks/usePartnerKycStatus';
import useLiveRefresh from '@/hooks/useLiveRefresh';
import LiveStatus from './LiveStatus';
import PartnerAvailability from './PartnerAvailability';
type Step = {
    id: number,
    title: string,
    route?: string
};

/* ================= STEPS ================= */

const STEPS: Step[] = [
    { id: 1, title: "Vehicle", route: "/partner/onboarding/vehicle" },
    { id: 2, title: "Documents", route: "/partner/onboarding/documents" },
    { id: 3, title: "Bank", route: "/partner/onboarding/bank" },
    { id: 4, title: "Review" },
    { id: 5, title: "Video KYC" },
    { id: 6, title: "Pricing" },
    { id: 7, title: "Final Review" },
    { id: 8, title: "Live" },
];

const TOTAL_STEPS = STEPS.length;

function PartnerDashboard({ openPricing = false }: { openPricing?: boolean }) {
    const { userData } = useSelector((state: RootState) => state.user)
    const activeStep = userData ? userData.partnerOnBoardingSteps + 1 : 0
    const router = useRouter()
    const [requestLoading,setRequestLoading]=useState(false)
    const [showPricing,setShowPricing]=useState(openPricing)
    const [vehicleData,setVehicleData]=useState<IVehicle | null>(null)
    const canEditPricing = userData?.partnerStatus === "approved" && userData.videoKycStatus === "approved"
    usePartnerKycStatus(activeStep === 5 && userData?.role === "partner")

    useLiveRefresh(["vehicle"], async signal => {
        const { data } = await axios.get<IVehicle>("/api/partner/onboarding/pricing", { signal })
        if (!signal.aborted) setVehicleData(data)
    }, { enabled: canEditPricing, key: activeStep })

    const goToStep = (step: Step) => {

        if (step.id === 6 && canEditPricing) {
            setShowPricing(true)
            return;
        }
        if (step.route && step.id <= activeStep) {
            router.push(step.route)
        }
    }

    const progressPercentage = ((activeStep - 1) / (TOTAL_STEPS - 1)) * 100
    return (
        <div className='min-h-screen bg-linear-to-br from-gray-100 to-gray-200 px-4 pt-28 pb-20'>
            <div className='max-w-7xl mx-auto space-y-16'>
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className='text-4xl font-bold'>Partner Onboarding</h1>
                        <p className='text-gray-600 mt-3'>Complete all steps to activate your account</p>
                    </div>
                    <LiveStatus />
                </div>

                <div className='rounded-3xl border border-zinc-200 bg-white px-4 py-6 shadow-sm sm:p-8'>
                    <div className='relative'>

                        <div className='absolute left-0 top-7 hidden h-[3px] w-full rounded-full bg-zinc-200 sm:block' />
                        <motion.div
                            animate={{ width: `${progressPercentage}%` }}
                            transition={{ duration: 0.6 }}
                            className="absolute left-0 top-7 hidden h-[3px] rounded-full bg-teal-700 sm:block"
                        />
                        <div className='relative grid grid-cols-4 gap-4 sm:flex sm:justify-between'>
                            {STEPS.map(s => {
                                const completed = s.id < activeStep
                                const active = s.id == activeStep
                                const locked = s.id > activeStep

                                return (
                                    <motion.div
                                        key={s.id}
                                        whileHover={!locked ? { scale: 1.1 } : {}}
                                        onClick={() => goToStep(s)}
                                        className="flex flex-col items-center z-10 cursor-pointer"
                                    >
                                        <div
                                            className={`flex h-11 w-11 items-center justify-center rounded-full border-2 transition-all sm:h-14 sm:w-14
                                                     ${completed
                                                    ? "border-teal-800 bg-teal-800 text-white"
                                                    : active
                                                        ? "border-black bg-white"
                                                        : "border-gray-300 text-gray-400 bg-white"
                                                }`}
                                        >
                                            {
                                                completed ? (
                                                    <Check size={20} />
                                                ) : locked ? (
                                                    <Lock size={20} />
                                                ) : (
                                                    s.id
                                                )
                                            }

                                        </div>
                                        <p className='mt-3 text-sm font-semibold text-center'>{s.title}</p>

                                    </motion.div>
                                )
                            })}
                        </div>
                    </div>
                </div>

                {
                    activeStep == 4 && userData?.partnerStatus === "rejected" && (
                        <RejectionCard
                            title="Partner Rejected"
                            reason={userData.rejectionReason}
                            actionLabel={`Review and Update`}
                            onAction={() => {
                                router.push("/partner/onboarding/vehicle")
                            }}
                        />
                    )

                }

                {
                    activeStep == 4 && userData?.partnerStatus === "pending" && (
                        <StatusCard
                            icon={<Clock size={18} />}
                            title={"Documents under review"}
                            desc={"Admin is verifying your documents."}
                        />
                    )
                }



                {
                    activeStep === 5 && (
                    userData?.videoKycStatus === "rejected" ? (
                        <RejectionCard
                            title="Video KYC Rejected"
                            reason={userData?.videoKycRejectionReason}
                            actionLabel={requestLoading?"Requesting...":"Request Again"}
                            onAction={async ()=>{
                                setRequestLoading(true)
                              await axios.get("/api/partner/video-kyc/request")
                              setRequestLoading(false)
                            }}
                        />
                    ):   userData?.videoKycStatus === "in_progress" && userData?.videoKycRoomId ?(
                        <ActionCard
                        icon={<Video size={18}/>}
                        title={"Admin Started Video KYC"}
                        button={"Join Call"}
                        onclick={
                            ()=>window.location.assign(`/video-kyc/${userData.videoKycRoomId}`)
                        }
                        />
                    ):
                    <StatusCard
                     icon={<Clock size={20} />}
                     title="Waiting for Admin"
                      desc="Admin will initiate Video KYC shortly."
                    />
                )

                
            
                }

                {activeStep === 6 && canEditPricing && (
                    <ActionCard
                        icon={<Check size={18} />}
                        title="Video KYC approved"
                        button="Continue to Pricing"
                        onclick={() => setShowPricing(true)}
                    />
                )}

                

{activeStep==7  && vehicleData?.status=="pending" && (
    <StatusCard
     icon={<Clock size={20} />}
        title="Pricing Under Review"
        desc="Admin is reviewing your pricing."
    />
)}
{activeStep==7  && vehicleData?.status=="rejected" && (
    <RejectionCard
      title="Pricing Rejected"
        reason={vehicleData.rejectionReason}
        actionLabel="Edit & Resubmit"
        onAction={() => setShowPricing(true)}
    />
)}

{activeStep==8 && vehicleData?.status=="approved" && (
    <motion.div
    initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-black text-white rounded-3xl p-10 shadow-2xl"
    >
        <h2 className='text-2xl font-bold'>
            Your vehicle is approved
        </h2>

        <div className="mt-4"><PartnerAvailability /></div>
        <button onClick={() => router.push("/partner/bookings")} className='mt-6 bg-white text-black px-6 py-3 rounded-xl font-semibold flex items-center gap-2'>
         Go to Bookings <ArrowRight size={16}/>
        </button>

    </motion.div>
)}


          <PartnerEarning/>
            </div>
          
          <PricingModal
          open={showPricing && canEditPricing && (!openPricing || activeStep === 6)}
          onClose={() => {
              setShowPricing(false)
              if (openPricing) router.replace("/", { scroll: false })
          }}
          data={vehicleData}
          />


        </div>
    )
}

export default PartnerDashboard
