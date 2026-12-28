# Architecture

Movexa uses two independently started services. The Next.js App Router serves browser views and HTTP APIs. The Express and Socket.IO service manages driver location and presence. Mongoose models store users, vehicles, bookings, messages, verification documents and bank details in MongoDB.

| Layer | Responsibility |
| --- | --- |
| Next.js, React, Tailwind CSS | Home, rider checkout, ride views, partner dashboards and administration |
| Auth.js and Redux Toolkit | Server sessions and role checks, plus browser account state |
| Next.js API routes | Booking transitions, chat, payment verification and provider requests |
| MongoDB change streams and SSE | Change notifications for profile, bookings, chat, nearby vehicles and other app views |
| Express and Socket.IO | Partner presence, authorized ride rooms and driver location updates |
| Geoapify, OSRM and Leaflet | Address search and tiles, driving routes and map display |

## Booking lifecycle

```mermaid
stateDiagram-v2
    [*] --> requested: Rider requests an available vehicle
    requested --> rejected: Partner declines
    requested --> awaiting_payment: Assigned partner accepts
    awaiting_payment --> confirmed: Payment verified or cash selected
    confirmed --> started: Pickup OTP verified
    started --> completed: Drop-off OTP verified
```

Booking creation validates coordinates and checks that the driver is online and the selected vehicle is approved and active. The server obtains a driving route to calculate the fare. Partner actions constrain the database update by booking, driver and current state. Online payment is verified on the server before confirmation.

## Realtime paths

The authenticated `/api/realtime` stream emits change notifications. Clients refetch the relevant data using the authorized HTTP endpoints. If the stream is unavailable, the refresh hook falls back to polling. Live driver coordinates travel over Socket.IO separately from ride messages. The app issues short-lived socket credentials through `/api/realtime/socket-token`, and the socket service checks identity and ride-room membership.

## Deployment shape

Run the web app and socket service as separate processes with access to the same database. The browser-visible socket URL must resolve over HTTPS when the website uses HTTPS. Configure the web origin on the socket service and choose a hosting environment that supports long-lived connections for Socket.IO and SSE. Use test-provider accounts for previews.
