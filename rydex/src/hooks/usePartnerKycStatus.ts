"use client";

import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import type { IUser } from "@/models/user.model";
import type { RootState } from "@/redux/store";
import { setUserData } from "@/redux/userSlice";
import { useRealtimeOnline } from "@/hooks/useLiveRefresh";

export default function usePartnerKycStatus(enabled: boolean) {
    const dispatch = useDispatch();
    const online = useRealtimeOnline();
    const status = useSelector((state: RootState) => state.user.userData?.videoKycStatus);
    const roomId = useSelector((state: RootState) => state.user.userData?.videoKycRoomId);
    const step = useSelector((state: RootState) => state.user.userData?.partnerOnBoardingSteps);

    useEffect(() => {
        if (!enabled || online) return;

        const request = new AbortController();
        let timer: ReturnType<typeof setTimeout>;
        async function refresh() {
            try {
                const { data } = await axios.get<IUser>("/api/user/me", {
                    signal: request.signal,
                    timeout: 5000,
                });
                if (!request.signal.aborted && data.role === "partner" && (
                    data.videoKycStatus !== status || data.videoKycRoomId !== roomId ||
                    data.partnerOnBoardingSteps !== step
                )) {
                    dispatch(setUserData(data));
                    return;
                }
            } catch {
                // Keep checking if a request fails during the call.
            }
            if (!request.signal.aborted) timer = setTimeout(refresh, 1000);
        }

        void refresh();
        return () => {
            request.abort();
            clearTimeout(timer);
        };
    }, [dispatch, enabled, online, status, roomId, step]);
}
