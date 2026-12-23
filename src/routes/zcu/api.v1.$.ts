import { createFileRoute } from "@tanstack/react-router";
import { proxyRead, readOptions, jsonResponse } from "@/lib/zcu/http";

export const Route = createFileRoute("/zcu/api/v1/$")({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        proxyRead(params._splat ?? "", new URL(request.url).searchParams),
      POST: () => jsonResponse({ error: "This endpoint is read-only." }, 405),
      OPTIONS: readOptions,
    },
  },
});
