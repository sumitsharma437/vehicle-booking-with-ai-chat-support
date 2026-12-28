'use client'
import { useSession } from 'next-auth/react'
import { useEffect } from 'react'
import { useSelector } from 'react-redux'
import useGetMe from './hooks/useGetMe'
import { useRealtimeConnection } from './hooks/useLiveRefresh'
import usePartnerPresence from './hooks/usePartnerPresence'
import { closeSocket } from './lib/socket'
import type { RootState } from './redux/store'

function InitUser() {
    const { status } = useSession()
    const partnerId = useSelector((state: RootState) => {
        const account = state.user.userData
        return account?.role === "partner" && account.partnerStatus === "approved" &&
            account.partnerOnBoardingSteps >= 7 ? String(account._id) : undefined
    })
    useRealtimeConnection(status === "authenticated")
    useGetMe(status === "authenticated")
    usePartnerPresence(status === "authenticated" ? partnerId : undefined)
    useEffect(() => {
        if (status === "unauthenticated") closeSocket()
    }, [status])
    return null
}

export default InitUser
