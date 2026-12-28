# HTTP API reference

Relative paths in this guide use the Next.js app origin, except the socket readiness check. The app uses Auth.js session cookies, and protected routes enforce role or record ownership checks where applicable. Browser requests should use the same origin and session as the app.

## Account, rides and payment

| Method and path | Purpose |
| --- | --- |
| `POST /api/auth/register` | Create an account and issue an email verification code |
| `POST /api/auth/verify-email` | Validate the email verification code |
| `GET /api/user/me` | Return the signed-in profile |
| `POST /api/vehicles/near-by` | Find eligible vehicles near the pickup point |
| `POST /api/booking/create` | Create a ride request using `driverId`, `vehicleId`, pickup and drop addresses, GeoJSON locations, and `mobileNumber` |
| `GET /api/user/bookings` | List the rider's bookings |
| `GET /api/partner/bookings/pending` | List offers for the signed-in partner |
| `GET /api/partner/bookings/:id/accept` or `/reject` | Record the assigned partner's decision |
| `POST /api/payment/create` | Prepare a Razorpay order for a booking awaiting payment |
| `POST /api/payment/verify` | Verify the Razorpay order, payment and signature before confirmation |
| `GET /api/booking/:id/confirm` | Confirm a cash booking awaiting payment |
| `GET /api/booking/:id/cancel` | Cancel an eligible booking |
| `POST /api/partner/bookings/otp/:stop/send` or `/verify` | Send or verify the pickup or drop-off code. `:stop` is `pickup` or `drop`. |

For the booking API, GeoJSON uses `[longitude, latitude]`. The UI map and route helpers use `[latitude, longitude]`. The source retains several state-changing GET endpoints used by the existing frontend. Move those to POST in a future API revision.

## Chat and realtime

| Method and path | Request and result |
| --- | --- |
| `POST /api/chat/get-all` | `{ "bookingId": "…" }`. Returns stored messages for a participant of the ride. |
| `POST /api/chat/send` | `{ "bookingId": "…", "text": "…" }`. Stores a message in an active ride chat. The server derives the sender. |
| `POST /api/chat/ai-suggestions` | `{ "lastMessage": "…", "role": "user" }`. Returns provider-generated text encoded as a JSON string, which the client parses for `suggestions`. The partner side uses `"driver"`. |
| `GET /api/realtime` | Authenticated SSE event stream |
| `GET /api/realtime/socket-token` | Issue short-lived socket credentials for the session |
| `GET /health` on the socket service | Returns database readiness |

[AI chat documentation](ai-chat.md) covers the suggestion workflow and its limits.

## Partner and admin routes

- `/api/partner/onboarding/{vehicle,documents,bank,pricing}` handles partner onboarding.
- `/api/admin/dashboard` and `/api/admin/earning` provide admin statistics and earnings.
- `/api/admin/reviews/{partner,vehicle}/:id` and its `approve` and `reject` routes load and decide reviews.
- `/api/admin/video-kyc/`, `/api/partner/video-kyc/` and `/api/video-kyc/token` support the verification workflow.

See [`rydex/src/app/api/`](../rydex/src/app/api/) for exact handler methods, response fields and status codes.
