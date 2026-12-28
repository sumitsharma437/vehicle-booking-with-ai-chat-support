'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import Image from 'next/image';
import { CheckCircle, Mic, MicOff, PhoneOff, Video, VideoOff, X, XCircle } from 'lucide-react';
import { useParams } from 'next/navigation';
import axios from 'axios';
import { AnimatePresence,motion } from 'motion/react';
import usePartnerKycStatus from '@/hooks/usePartnerKycStatus';
function VideoKycPage() {
  const { userData } = useSelector((state: RootState) => state.user)
  const containerRef = useRef<HTMLDivElement>(null)
  const leaving = useRef(false)
  const [joined, setJoined] = useState(false)
  const previewRef = useRef<HTMLVideoElement>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [isCameraOn, setIsCameraOn] = useState(true)
  const [isMicOn, setIsMicOn] = useState(true)
 const {roomId}=useParams()
 const [loading,setLoading]=useState(false)
 const [callError,setCallError]=useState("")
 const [decisionError, setDecisionError] = useState("")
 const [reason,setReason]=useState("")
 const [aLoading,setALoading]=useState(false)
 const [rLoading,setRLoading]=useState(false)
 const [showApprovalModal,setShowApprovalModel]=useState(false)
  const [showRejectionModal,setShowRejectionModel]=useState(false)
  const leaveCall = useCallback((destination: "/" | "/?onboarding=pricing") => {
    if (leaving.current) return
    leaving.current = true
    // ZEGO 2.17.3 can run its deferred logout after destroy() clears its tracer.
    // Keep the call in its own document and release the SDK with that document.
    window.location.replace(destination)
  }, [])
  const roomStatus = userData?.videoKycRoomId === roomId ? userData?.videoKycStatus : undefined
  const partnerInRoom = userData?.role === "partner" && typeof roomId === "string"
  usePartnerKycStatus(partnerInRoom && roomStatus !== "approved" && roomStatus !== "rejected")

  useEffect(() => {
    if (!partnerInRoom) return
    if (roomStatus === "approved") leaveCall("/?onboarding=pricing")
    if (roomStatus === "rejected") leaveCall("/")
  }, [partnerInRoom, roomStatus, leaveCall])

  useEffect(() => {
    if (joined) return
    let localStream: MediaStream | undefined
    let cancelled = false
    const init = async () => {
      try {
        localStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true
        })
        if (cancelled) {
          localStream.getTracks().forEach(track => track.stop())
          return
        }
        setStream(localStream)
        if (previewRef.current) {
          previewRef.current.srcObject = localStream
        }
      } catch (error) {
        console.log(error)
      }


    }

    init()
    return () => {
      cancelled = true
      localStream?.getTracks().forEach(track => track.stop())
    }
  }, [joined])

  const toggleCamera = () => {
    if (!stream) return
    stream.getVideoTracks().forEach((track) => track.enabled = !isCameraOn);
    setIsCameraOn(!isCameraOn)
  }

  const toggleMic = () => {

    if (!stream) return
    stream.getAudioTracks().forEach((track) => track.enabled = !isMicOn);
    setIsMicOn(!isMicOn)
  }

  const submitDecision = async (action: "approved" | "rejected") => {
    if (aLoading || rLoading || typeof roomId !== "string") return
    const setSaving = action === "approved" ? setALoading : setRLoading
    setDecisionError("")
    setSaving(true)
    try {
      await axios.post("/api/admin/video-kyc/complete", { roomId, action, reason }, { timeout: 10000 })
      leaveCall("/")
    } catch (error) {
      const message = axios.isAxiosError<{ message: string }>(error) ? error.response?.data?.message : undefined
      setDecisionError(message || "Could not save the decision. Try again.")
    } finally {
      setSaving(false)
    }
  }




  const startCall = async () => {
    if (!containerRef.current || typeof roomId !== "string") return
    setLoading(true)
    setCallError("")

    try {
      const [{ ZegoUIKitPrebuilt }, { data: { appId, token, userId, displayName } }] = await Promise.all([
        import("@zegocloud/zego-uikit-prebuilt"),
        axios.post("/api/video-kyc/token", { roomId }),
      ])
      if (!containerRef.current || leaving.current) return
      const kitToken = ZegoUIKitPrebuilt.generateKitTokenForProduction(
        appId, token, roomId, userId, displayName
      )

      const zp = ZegoUIKitPrebuilt.create(kitToken)
      zp.joinRoom({
        container: containerRef.current,
        scenario: {
          mode: ZegoUIKitPrebuilt.OneONoneCall, // To implement 1-on-1 calls, modify the parameter 
        },
        showPreJoinView: false,
        onLeaveRoom: () => leaveCall("/"),

      });
      setJoined(true)
    } catch {
      setCallError("Could not join the video KYC call. Please try again.")
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className='min-h-screen bg-black text-white flex flex-col'>
      <div className='px-6 py-4 border-b border-white/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4'>
        <div>
          <Image src="/movexa-logo.webp" alt="MOVEXA" width={86} height={44} className="rounded-md" priority />
          <p className='text-xs text-gray-400'>{userData?.role == "admin" ? "Admin Verification" : "Partner Video KYC"}</p>
        </div>

        {joined && (
          <div className='flex flex-wrap gap-3'>
           {userData?.role==="admin" && (
            <>
            <button 
            className='bg-green-600 hover:bg-green-700 px-4 py-2 rounded-full text-sm flex items-center gap-2'
             onClick={()=>{
              setDecisionError("")
              setShowApprovalModel(true)
         
            }   
            }
              ><CheckCircle size={16}/> Approve</button>
            <button 
            className='bg-red-600 hover:bg-red-700 px-4 py-2 rounded-full text-sm flex items-center gap-2' 
            onClick={()=>{
              setDecisionError("")
              setShowRejectionModel(true)
              
              }}
              ><XCircle size={16}/> Reject</button>
            </>
           )}
           <button 
           className='bg-red-700 hover:bg-red-800 px-4 py-2 rounded-full text-sm flex items-center gap-2'
           onClick={()=>leaveCall("/")}
           ><PhoneOff size={16}/> End Call</button>
          </div>
        )}

      </div>
      <div className='flex-1 relative'>
        <div ref={containerRef} className={`absolute inset-0 ${
            joined ? "block" : "hidden"
          }`}/>
        {!joined && (
          <div className='h-full flex items-center justify-center px-4 py-10'>
            <div className='w-full max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-12 items-center'>
              <div className='relative rounded-2xl overflow-hidden border border-white/10 bg-white/5'>
                <video
                  ref={previewRef}
                  autoPlay
               
                  playsInline
                  className='w-full h-[300px] sm:h-[400px] object-cover'
                />

                {!isCameraOn && (
                  <div className='absolute inset-0 bg-black flex items-center justify-center'><VideoOff size={40}/></div>
                )}
              </div>

<div className='space-y-8 text-center lg:text-left'>
<h1 className='text-3xl sm:text-4xl font-bold'>
Secure Video KYC
</h1>
<div className='flex justify-center lg:justify-start gap-6'>
  <button
  onClick={toggleCamera}
  className={`w-14 h-14 rounded-full flex items-center justify-center transition ${
                      isCameraOn
                        ? "bg-white text-black"
                        : "bg-white/10 border border-white/20"
                    }`}
  >{isCameraOn?<Video/>:<VideoOff/>}</button>

  <button
  onClick={toggleMic}
  className={`w-14 h-14 rounded-full flex items-center justify-center transition ${
                      isMicOn
                        ? "bg-white text-black"
                        : "bg-white/10 border border-white/20"
                    }`}
  >{isMicOn?<Mic/>:<MicOff/>}</button>
</div>

<button
   onClick={startCall}
   className="w-full bg-white text-black py-4 rounded-xl font-semibold"
   disabled={loading}
>
  {loading?"Connecting...":"Join Secure Call"}
 
</button>
{callError && <p role="alert" className="text-sm text-red-400">{callError}</p>}


</div>

            </div>
          </div>
        )}
      </div>
 <AnimatePresence>
  {showApprovalModal && (
    <motion.div
     initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
    >
      <motion.div
      initial={{ scale: 0.9 }}
        animate={{ scale: 1 }}
        className="relative bg-[#111] w-full max-w-md rounded-2xl p-6 shadow-2xl"
      >
        <button className='absolute top-4 right-4 text-gray-400' onClick={()=>setShowApprovalModel(false)}><X size={16}/></button>

        <h2 className='text-lg font-semibold mb-4'>
          Confirm Approval
        </h2>
{decisionError && <p role="alert" className="mb-3 text-sm text-red-400">{decisionError}</p>}
<div className='flex gap-4'>
 <button onClick={()=>setShowApprovalModel(false)} className='flex-1 border rounded-xl py-2'>Cancel</button>
        <button className='flex-1 bg-green-600 rounded-xl py-2' disabled={aLoading} onClick={() => submitDecision("approved")}>{aLoading?"Processing...":"Approve"}</button>
</div>
       

      </motion.div>

    </motion.div>
  )}
 </AnimatePresence>

 <AnimatePresence>
  {showRejectionModal && (
    <motion.div
     initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
    >
      <motion.div
      initial={{ scale: 0.9 }}
        animate={{ scale: 1 }}
        className="relative bg-[#111] w-full max-w-md rounded-2xl p-6 shadow-2xl"
      >
        <button className='absolute top-4 right-4 text-gray-400' onClick={()=>setShowRejectionModel(false)}><X size={16}/></button>

        <h2 className='text-lg font-semibold mb-4'>
          Reject Partner
        </h2>

        <textarea
        placeholder='Give Rejection Reason'
         value={reason}
         onChange={(e)=>setReason(e.target.value)}
         className='w-full bg-white/10 border border-white/20 rounded-xl p-3 mb-4 text-sm'/>
{decisionError && <p role="alert" className="mb-3 text-sm text-red-400">{decisionError}</p>}
<div className='flex gap-4'>
 <button onClick={()=>setShowRejectionModel(false)} className='flex-1 border rounded-xl py-2'>Cancel</button>
        <button className='flex-1 bg-green-600 rounded-xl py-2' disabled={rLoading} onClick={() => submitDecision("rejected")}>{rLoading?"Processing...":"Reject"}</button>
</div>
       

      </motion.div>

    </motion.div>
  )}
 </AnimatePresence>
    </div>
  )
}

export default VideoKycPage
