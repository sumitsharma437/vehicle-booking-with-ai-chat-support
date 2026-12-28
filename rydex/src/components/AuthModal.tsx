'use client'
import React, { useState } from 'react'
import { AnimatePresence, motion } from "motion/react"
import { CircleDashed, Lock, Mail, User, X } from 'lucide-react'
import Image from 'next/image'
import axios from 'axios'
import { useRouter } from 'next/navigation'

import { signIn } from 'next-auth/react'
type propType = {
    open: boolean,
    onClose: () => void
}
type stepType = "login" | "signup" | "otp"

const fieldClass = 'flex items-center gap-3 rounded-xl border border-black/20 px-4 py-3 home-dark:border-home-outline home-dark:bg-home-base home-dark:focus-within:border-home-accent'
const inputClass = 'w-full bg-transparent text-sm outline-none home-dark:placeholder:text-home-muted'
const mutedClass = 'text-gray-500 home-dark:text-home-muted'
const errorClass = 'text-red-500 home-dark:text-red-300'
const actionClass = 'flex h-11 w-full items-center justify-center rounded-xl bg-black font-semibold text-white transition-colors hover:bg-gray-900 home-dark:bg-home-accent home-dark:text-home-on-accent home-dark:hover:bg-home-accent-hover home-dark:focus-visible:outline-2 home-dark:focus-visible:outline-offset-2 home-dark:focus-visible:outline-home-accent'
const switchClass = 'font-medium text-black hover:underline home-dark:text-home-accent'

function AuthModal({ open, onClose }: propType) {
    const [step, setStep] = useState<stepType>("login")
    const [name, setName] = useState("")
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [loading, setLoading] = useState(false)
    const [err, setErr] = useState("")
    const [otp, setOtp] = useState(["", "", "", "", "", ""])
    const router = useRouter()

    const handleSignUp = async () => {
        setLoading(true)
        try {
            await axios.post("/api/auth/register", {
                name, email, password
            })
           setErr("")
            setStep("otp")
            setLoading(false)
        } catch (error) {
            setLoading(false)
            setErr(axios.isAxiosError(error) ? error.response?.data?.message ?? "Could not sign up." : "Could not sign up.")
        }
    }
    const handleVerifyEmail = async () => {
        setLoading(true)
        try {
            await axios.post("/api/auth/verify-email", {
                email,otp:otp.join("")
            })
           setOtp(["", "", "", "", "", ""])
           setErr("")
            setStep("login")
            setLoading(false)
        } catch (error) {
            setLoading(false)
            setErr(axios.isAxiosError(error) ? error.response?.data?.message ?? "Could not verify email." : "Could not verify email.")
        }
    }

    const handleLogin = async () => {
        setLoading(true)
        setErr("")
        try {
            const result = await signIn("credentials", { email: email.trim(), password, redirect: false })
            if (result?.error) setErr("Check your email and password and make sure your email is verified.")
            else if (result?.ok) {
                onClose()
                router.refresh()
            }
        } catch {
            setErr("Could not sign in. Please try again.")
        } finally {
            setLoading(false)
        }
    }

    const handleGoogleLogin = async () => {
        await signIn("google",{
            callbackUrl:"/"
        })
    }

    const handleChangeOtp=(index:number,value:string)=>{
        if (!/^[0-9]?$/.test(value)) return
        const updated=[...otp]
        updated[index]=value
        setOtp(updated)

        if(value && index<otp.length-1){
            document.getElementById(`otp-${index+1}`)?.focus()
        }
        if(!value && index>0){
            document.getElementById(`otp-${index-1}`)?.focus()
        }
    }


    return (
        <AnimatePresence>
            {open && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-md"
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 40 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            transition={{ duration: 0.35, ease: "easeOut" }}
                            exit={{ opacity: 0, scale: 0.95, y: 40 }}
                            className="fixed inset-0 z-[100] flex items-center justify-center px-4"
                        >
                            <div className='relative w-full max-w-md rounded-3xl border border-black/10 bg-white p-6 text-black shadow-[0_40px_100px_rgba(0,0,0,0.35)] sm:p-8 home-dark:border-home-line home-dark:bg-home-panel home-dark:text-home-text'>
                                <div className={`absolute right-4 top-4 transition hover:text-black home-dark:hover:text-home-text ${mutedClass}`} onClick={onClose}>
                                    <X size={20} />
                                </div>
                                <div className='mb-6 text-center'>
                                    <h1 className='text-3xl font-extrabold tracking-widest'>MOVEXA</h1>
                                    <p className={`mt-1 text-xs ${mutedClass}`}>Premium Vehicle Booking</p>
                                </div>

                                <button className=' w-full h-11 rounded-xl
                  border border-black/20
                  flex items-center justify-center gap-3
                  text-sm font-semibold
                  hover:bg-black hover:text-white
                  transition home-dark:border-home-outline home-dark:hover:bg-home-control home-dark:focus-visible:outline-home-accent' onClick={handleGoogleLogin}>
                                    <Image src="/google.png" alt='Google' width={20} height={20} />
                                    Continue with Google
                                </button>

                                <div className='flex items-center gap-4 my-6'>
                                    <div className='h-px flex-1 bg-black/10 home-dark:bg-home-line' />
                                    <div className={`text-xs ${mutedClass}`}>OR</div>
                                    <div className='h-px flex-1 bg-black/10 home-dark:bg-home-line' />
                                </div>
                                <div>
                                    {step == "login" && (
                                        <motion.div
                                            initial={{ opacity: 0, x: 20 }}
                                            animate={{ opacity: 1, x: 0 }}

                                        >
                                            <h1 className='text-xl font-semibold' >Welcome back</h1>
                                            <div className='mt-5 space-y-4'>
                                                <div className={fieldClass}>
                                                    <Mail size={18} className={mutedClass} />
                                                    <input type="email" placeholder='Email' className={inputClass} onChange={(e) => setEmail(e.target.value)} value={email} />
                                                </div>
                                                <div className={fieldClass}>
                                                    <Lock size={18} className={mutedClass} />
                                                    <input type="password" placeholder='Password' className={inputClass} onChange={(e) => setPassword(e.target.value)} value={password} />
                                                </div>

                                                {err && <p role="alert" className={errorClass}>{err}</p>}
                                                <button className={actionClass} onClick={handleLogin} disabled={loading}>{!loading ? "Login" : <CircleDashed size={18} className='animate-spin' />}</button>

                                            </div>
                                            <p className={`mt-6 text-center text-sm ${mutedClass}`}> Don’t have an account? <button type="button" onClick={() => { setErr(""); setStep("signup") }} className={switchClass}>Sign Up</button></p>

                                        </motion.div>
                                    )}
                                    {step == "signup" && (
                                        <motion.div
                                            initial={{ opacity: 0, x: 20 }}
                                            animate={{ opacity: 1, x: 0 }}

                                        >
                                            <h1 className='text-xl font-semibold' >Create Account</h1>
                                            <div className='mt-5 space-y-4'>
                                                <div className={fieldClass}>
                                                    <User size={18} className={mutedClass} />
                                                    <input type="text" placeholder='Full Name' className={inputClass} onChange={(e) => setName(e.target.value)} value={name} />
                                                </div>
                                                <div className={fieldClass}>
                                                    <Mail size={18} className={mutedClass} />
                                                    <input type="email" placeholder='Email' className={inputClass} onChange={(e) => setEmail(e.target.value)} value={email} />
                                                </div>
                                                <div className={fieldClass}>
                                                    <Lock size={18} className={mutedClass} />
                                                    <input type="password" placeholder='Password' className={inputClass} onChange={(e) => setPassword(e.target.value)} value={password} />
                                                </div>

                                                {err && <p className={errorClass}>*{err}</p>}

                                                <button className={actionClass} disabled={loading} onClick={handleSignUp}>{!loading ? "Send Otp" : <CircleDashed size={18} className='animate-spin' />}</button>

                                            </div>
                                            <p className={`mt-6 text-center text-sm ${mutedClass}`}> Already have an account? <button type="button" onClick={() => { setErr(""); setStep("login") }} className={switchClass}>Login</button></p>

                                        </motion.div>
                                    )}

                                    {step == "otp" && (
                                        <motion.div
                                            key="otp"
                                            initial={{ opacity: 0, x: 20 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            exit={{ opacity: 0, x: -20 }}
                                        >
                                            <h2 className='text-xl font-semibold'>Verify Email</h2>

                                            <div className='mt-6 flex justify-between gap-2'>
                                              {otp.map((digit,i)=>(
                                                <input 
                                                key={i} 
                                                id={`otp-${i}`}
                                                value={digit}
                                                maxLength={1}
                                               className='w-10 h-12 sm:w-12
                            text-center text-lg font-semibold
                            rounded-xl bg-white
                            border border-black/20
                            outline-none home-dark:border-home-outline home-dark:bg-home-base home-dark:focus:border-home-accent'
                            onChange={(e)=>handleChangeOtp(i,e.target.value)}
                                            
                                            />
                                            
                                              ))}
                                            </div>
                                            
                                                {err && <p className={errorClass}>*{err}</p>}
                                            <button className={`mt-6 ${actionClass}`} onClick={handleVerifyEmail}>{!loading ? "Verify OTP and Create Account" : <CircleDashed size={18} className='animate-spin' />}</button>

                                        </motion.div>
                                    )}
                                </div>



                            </div>

                        </motion.div>

                    </motion.div>
                </>
            )}
        </AnimatePresence>

    )
}

export default AuthModal
