"use client";

import axios from "axios";
import { useDispatch } from "react-redux";
import { setUserData } from "@/redux/userSlice";
import useLiveRefresh from "@/hooks/useLiveRefresh";

export default function useGetMe(enabled: boolean) {
    const dispatch = useDispatch();
    useLiveRefresh(["profile"], async signal => {
        try {
            const { data } = await axios.get("/api/user/me", { signal });
            if (!signal.aborted) dispatch(setUserData(data));
        } catch (error) {
            if (signal.aborted || !axios.isAxiosError(error)) return;
            const status = error.response?.status;
            if (status === 401 || status === 400 || status === 404) dispatch(setUserData(null));
        }
    }, { enabled });
}
