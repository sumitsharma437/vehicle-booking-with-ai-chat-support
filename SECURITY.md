# Security reporting

Use the [private vulnerability reporting form](https://github.com/sumitsharma437/vehicle-booking-with-ai-chat-support/security/advisories/new) for security findings. If the form is unavailable, contact [@sumitsharma437](https://github.com/sumitsharma437) privately. Include the affected commit, impact and enough context to reproduce the issue safely. Keep keys and real rider or partner records out of the report.

## Running Movexa safely

- Use HTTPS for the app and socket service. Give each environment distinct Auth.js, socket and provider credentials.
- Treat every `NEXT_PUBLIC_` variable as browser-visible. Restrict a Geoapify browser key to the intended origins where supported.
- Keep database credentials, SMTP passwords, Razorpay secrets, Gemini keys and ZEGO secrets on server processes.
- Use test payment keys and synthetic accounts when testing. If a credential is exposed, revoke or rotate it even if the file was removed.

The repository is maintained on `main`. A dependency audit or secret scan covers specific classes of issues and should be supplemented by application review.
