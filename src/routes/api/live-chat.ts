import { createFileRoute } from "@tanstack/react-router";
import { chatReadiness, postLiveChat } from "@/lib/live-chat.server";

export const Route = createFileRoute("/api/live-chat")({
  server: {
    handlers: {
      GET: () => chatReadiness(),
      POST: ({ request }) => postLiveChat(request),
    },
  },
});
