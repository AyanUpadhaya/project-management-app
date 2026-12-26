export const JOB_API_URLS = {
  arbeitnow: "https://www.arbeitnow.com/api/job-board-api",
  remoteok: "https://remoteok.com/api",
} as const;

export type JobSource = keyof typeof JOB_API_URLS;
export type RemoteStatus = "remote" | "not-remote" | "unknown";

export interface JobListing {
  id: string;
  source: JobSource;
  title: string;
  company: string;
  location?: string;
  remoteStatus: RemoteStatus;
  tags: string[];
  description?: string;
  postedAt?: string;
  url: string;
}

export interface JobProviderStatus {
  available: boolean;
  error?: string;
}

export interface JobsResponse {
  jobs: JobListing[];
  providers: Record<JobSource, JobProviderStatus>;
}

type JsonRecord = Record<string, unknown>;
type ProviderUrls = Record<JobSource, string>;

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

const asTags = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((tag): tag is string => typeof tag === "string" && !!tag.trim())
    : [];

const asHttpUrl = (value: unknown): string | undefined => {
  const url = asString(value);
  if (!url) return undefined;

  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "https:" || parsedUrl.protocol === "http:"
      ? parsedUrl.toString()
      : undefined;
  } catch {
    return undefined;
  }
};

const asDate = (value: unknown): string | undefined => {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const timestamp =
    typeof value === "number"
      ? new Date(value < 1_000_000_000_000 ? value * 1000 : value)
      : new Date(value);
  return Number.isNaN(timestamp.getTime()) ? undefined : timestamp.toISOString();
};

const plainText = (value: unknown): string | undefined => {
  const text = asString(value)
    ?.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();

  return text || undefined;
};

const normalizeArbeitnow = (payload: unknown): JobListing[] => {
  if (!isRecord(payload) || !Array.isArray(payload.data)) return [];

  return payload.data.flatMap((entry): JobListing[] => {
    if (!isRecord(entry)) return [];

    const title = asString(entry.title);
    const url = asHttpUrl(entry.url);
    if (!title || !url) return [];

    const id = asString(entry.slug) ?? url;
    return [
      {
        id: `arbeitnow:${id}`,
        source: "arbeitnow",
        title,
        company: asString(entry.company_name) ?? "Company not listed",
        location: asString(entry.location),
        remoteStatus:
          entry.remote === true
            ? "remote"
            : entry.remote === false
              ? "not-remote"
              : "unknown",
        tags: asTags(entry.tags),
        description: plainText(entry.description),
        postedAt: asDate(entry.created_at),
        url,
      },
    ];
  });
};

const normalizeRemoteOk = (payload: unknown): JobListing[] => {
  if (!Array.isArray(payload)) return [];

  return payload.flatMap((entry): JobListing[] => {
    if (!isRecord(entry)) return [];

    const title = asString(entry.position) ?? asString(entry.title);
    const url = asHttpUrl(entry.apply_url) ?? asHttpUrl(entry.url);
    if (!title || !url) return [];

    const id = asString(entry.id) ?? asString(entry.slug) ?? url;
    return [
      {
        id: `remoteok:${id}`,
        source: "remoteok",
        title,
        company: asString(entry.company) ?? "Company not listed",
        location: asString(entry.location),
        remoteStatus: "remote",
        tags: asTags(entry.tags),
        description: plainText(entry.description),
        postedAt: asDate(entry.date) ?? asDate(entry.epoch),
        url,
      },
    ];
  });
};

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const fetchProviderJobs = async (
  source: JobSource,
  url: string,
  fetcher: typeof fetch,
): Promise<{ jobs: JobListing[]; status: JobProviderStatus }> => {
  try {
    const response = await fetcher(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`${source} returned HTTP ${response.status}`);
    }

    const payload: unknown = await response.json();
    const jobs =
      source === "arbeitnow"
        ? normalizeArbeitnow(payload)
        : normalizeRemoteOk(payload);
    return { jobs, status: { available: true } };
  } catch (error) {
    return {
      jobs: [],
      status: { available: false, error: errorMessage(error) },
    };
  }
};

const deduplicateJobs = (jobs: JobListing[]): JobListing[] => {
  const seenUrls = new Set<string>();
  return jobs.filter((job) => {
    const key = job.url.toLowerCase().replace(/\/+$/, "");
    if (seenUrls.has(key)) return false;
    seenUrls.add(key);
    return true;
  });
};

export const fetchJobsFromProviders = async (
  urls: ProviderUrls = JOB_API_URLS,
  fetcher: typeof fetch = fetch,
): Promise<JobsResponse> => {
  const [arbeitnow, remoteok] = await Promise.all([
    fetchProviderJobs("arbeitnow", urls.arbeitnow, fetcher),
    fetchProviderJobs("remoteok", urls.remoteok, fetcher),
  ]);

  return {
    jobs: deduplicateJobs([...arbeitnow.jobs, ...remoteok.jobs]),
    providers: {
      arbeitnow: arbeitnow.status,
      remoteok: remoteok.status,
    },
  };
};
