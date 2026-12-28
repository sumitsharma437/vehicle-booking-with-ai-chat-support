import { io, Socket } from "socket.io-client"

let socket:Socket|null=null
let retry: ReturnType<typeof setTimeout> | undefined
export const getSocket=()=>{
    if(!socket){
        socket=io(process.env.NEXT_PUBLIC_SOCKET_SERVER_URL, {
            auth: callback => {
                fetch("/api/realtime/socket-token", { cache: "no-store", signal: AbortSignal.timeout(5000) })
                    .then(async response => response.ok ? await response.json() : {})
                    .then(credentials => callback(credentials))
                    .catch(() => callback({}));
            },
        })
        const connection = socket
        connection.on("connect_error", () => {
            if (connection.active || socket !== connection) return
            clearTimeout(retry)
            retry = setTimeout(() => {
                if (socket === connection) connection.connect()
            }, 2400)
        })
    }
  return socket
}

export function closeSocket() {
    clearTimeout(retry)
    socket?.disconnect()
    socket = null
}
