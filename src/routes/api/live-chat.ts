import { createFileRoute } from "@tanstack/react-router";
import { chatReadiness, postLiveChat } from "@/lib/live-chat.server";

export const Route = createFileRoute("/api/live-chat")({
  server: {
    handlers: {
      GET: ({ request }) => chatReadiness(new URL(request.url).searchParams.get("shippingCountry")),
      POST: ({ request }) => postLiveChat(request),
    },
  },
});
