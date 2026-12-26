import { fetchJobsFromProviders } from "../../src/lib/jobs";

export default async (request: Request): Promise<Response> => {
  if (request.method !== "GET") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const result = await fetchJobsFromProviders();
  const anyProviderAvailable = Object.values(result.providers).some(
    (provider) => provider.available,
  );

  return new Response(JSON.stringify(result), {
    status: anyProviderAvailable ? 200 : 502,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
    },
  });
};

export const config = {
  path: "/v1/functions/jobs",
};
