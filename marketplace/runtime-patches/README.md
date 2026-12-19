# Shared marketplace intake runtime change
The public Vercel application forwards /api/quick-inquiry to the existing marketplace Worker. This patch is for that runtime, not for the Vercel Next.js server.
Base runtime commit: 2089303ad4995945382e511a55e85903bc03f80e.
Apply the patch to the existing runtime checkout, copy quick-inquiry.mjs into tests/, run `node tests/quick-inquiry.mjs`, and use the normal runtime build and publication process. The isolated test requires runtime migrations and existing lead libraries. The endpoint creates private captured leads only, not routed or booked orders. No credential, private record, environment file or database export is included.
