# Bedrock Companion — Render

Node.js dashboard and an optional Bedrock bot for **servers that permit automated clients**.

## Aternos
Aternos prohibits fake players/bots to circumvent its automatic shutdown. This project intentionally does not implement movement, AFK prevention or a 24/7 bypass. Aternos servers can be started by authorized players using Aternos access permissions.

## Environment variables
- `MC_HOST`: your Bedrock server hostname (leave empty until configured).
- `MC_PORT`: Bedrock UDP port, usually `19132`.
- `BOT_NAME`: bot name; used with `MC_OFFLINE=true`.
- `MC_OFFLINE`: `true` only if a server permits unauthenticated clients. For authenticated Xbox/Microsoft access, use a persistent secure authentication setup; Render free services have ephemeral storage.
- `ENABLE_BOT`: `false` by default. Change only when the server permits bots.
- `PORT`: injected by Render.

## Deployment
Deploy as a Render Web Service using Node 20+, build `npm install`, start `npm start`, free plan. A web status endpoint is available at `/`, `/health`, and `/status`. A successful web status does **not** mean the Minecraft connection is running.
Render free web services sleep after 15 min of inactivity. Do not rely on free hosting for 24/7 execution.

This repo contains no credentials.
