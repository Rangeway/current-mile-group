import { BUILD_ID } from "../lib/build-id";

export const GET = () => new Response(JSON.stringify({ id: BUILD_ID }), { headers: { "Content-Type": "application/json" } });
