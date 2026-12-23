import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/$chain/qr/$hash")({
  server: {
    handlers: {
      GET: async ({ params }) => (await import("@/lib/qr.server")).qrResponse(params.hash),
    },
  },
});
