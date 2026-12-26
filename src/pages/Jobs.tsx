import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Briefcase, ExternalLink, MapPin, RefreshCw, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  fetchJobsFromProviders,
  type JobListing,
  type JobSource,
  type JobsResponse,
} from "@/lib/jobs";
import { Skeleton } from "@/components/ui/skeleton";

type SourceFilter = "all" | JobSource;

const TECH_ROLE_PATTERN =
  /\b(software|developer|engineer|engineering|frontend|front-end|backend|back-end|full[\s-]?stack|web|mobile|devops|sre|site reliability|platform|cloud|data|qa|quality assurance|test|cybersecurity|security|machine learning|artificial intelligence|programmer|programming|architect)\b/i;

const DEVELOPMENT_JOB_URLS = {
  arbeitnow: "/api/jobs/arbeitnow",
  remoteok: "/api/jobs/remoteok",
};

const SOURCE_LABELS: Record<JobSource, string> = {
  arbeitnow: "Arbeitnow",
  remoteok: "Remote OK",
};

const summarizeProviderErrors = (result: JobsResponse): string =>
  Object.entries(result.providers)
    .filter(([, status]) => !status.available)
    .map(([source, status]) => `${SOURCE_LABELS[source as JobSource]}: ${status.error}`)
    .join("; ");

const loadJobs = async (): Promise<JobsResponse> => {
  if (import.meta.env.DEV) {
    const result = await fetchJobsFromProviders(DEVELOPMENT_JOB_URLS);
    if (!Object.values(result.providers).some((provider) => provider.available)) {
      throw new Error(summarizeProviderErrors(result));
    }
    return result;
  }

  const response = await fetch("/v1/functions/jobs");
  const result = (await response.json()) as JobsResponse;
  if (!response.ok) {
    throw new Error(summarizeProviderErrors(result) || "Unable to load jobs.");
  }
  return result;
};

const formatPostedDate = (date: string | undefined): string | undefined => {
  if (!date) return undefined;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
  }).format(new Date(date));
};

function JobCard({ job }: { job: JobListing }) {
  const postedDate = formatPostedDate(job.postedAt);

  return (
    <Card className="h-full">
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="text-lg leading-snug">{job.title}</CardTitle>
            <CardDescription className="text-sm font-medium text-foreground/80">
              {job.company}
            </CardDescription>
          </div>
          <Badge variant="secondary">{SOURCE_LABELS[job.source]}</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          {job.location && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" />
              {job.location}
            </span>
          )}
          {postedDate && <span>Posted {postedDate}</span>}
          <span>
            {job.remoteStatus === "remote"
              ? "Remote"
              : job.remoteStatus === "not-remote"
                ? "Not marked remote"
                : "Remote status unknown"}
          </span>
        </div>
      </CardHeader>
      <CardContent className="flex h-full flex-col gap-4">
        {job.description && (
          <p className="line-clamp-3 text-sm text-muted-foreground">
            {job.description}
          </p>
        )}
        {job.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {job.tags.slice(0, 5).map((tag) => (
              <Badge key={tag} variant="outline" className="font-normal">
                {tag}
              </Badge>
            ))}
          </div>
        )}
        <div className="mt-auto flex items-center justify-between gap-3">
          <a
            href={job.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-muted-foreground underline-offset-4 hover:underline"
          >
            Source: {SOURCE_LABELS[job.source]}
          </a>
          <Button asChild size="sm">
            <a href={job.url} target="_blank" rel="noopener noreferrer">
              View listing <ExternalLink className="size-4" />
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Jobs() {
  const [search, setSearch] = useState("");
  const [remoteOnly, setRemoteOnly] = useState(true);
  const [techRolesOnly, setTechRolesOnly] = useState(true);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const {
    data,
    error,
    isError,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["job-listings"],
    queryFn: loadJobs,
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (data?.jobs ?? [])
      .filter((job) => !remoteOnly || job.remoteStatus === "remote")
      .filter(
        (job) =>
          !techRolesOnly ||
          TECH_ROLE_PATTERN.test(`${job.title} ${job.tags.join(" ")}`),
      )
      .filter((job) => sourceFilter === "all" || job.source === sourceFilter)
      .filter(
        (job) =>
          !query ||
          [
            job.title,
            job.company,
            job.location ?? "",
            job.description ?? "",
            ...job.tags,
          ]
            .join(" ")
            .toLowerCase()
            .includes(query),
      )
      .sort((first, second) => {
        if (!first.postedAt) return 1;
        if (!second.postedAt) return -1;
        return second.postedAt.localeCompare(first.postedAt);
      });
  }, [data?.jobs, remoteOnly, search, sourceFilter, techRolesOnly]);

  const failedProviders = Object.entries(data?.providers ?? {}).filter(
    ([, status]) => !status.available,
  );

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="inline-flex items-center gap-2 text-sm font-medium text-primary">
          <Briefcase className="size-4" />
          DevNexus Career Board
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Developer jobs
        </h1>
        <p className="max-w-3xl text-muted-foreground">
          Browse listings from multiple job sources. Applications open on the
          original listing, where you can confirm location and eligibility.
        </p>
      </header>

      <Card>
        <CardContent className="grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_auto_auto_auto] md:items-center">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search title, company, location, or skill"
              className="pl-9"
              aria-label="Search jobs"
            />
          </div>
          <Select
            value={sourceFilter}
            onValueChange={(value) => setSourceFilter(value as SourceFilter)}
          >
            <SelectTrigger className="w-full md:w-44" aria-label="Filter by source">
              <SelectValue placeholder="All sources" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sources</SelectItem>
              <SelectItem value="arbeitnow">Arbeitnow</SelectItem>
              <SelectItem value="remoteok">Remote OK</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2">
            <Switch
              id="remote-only"
              checked={remoteOnly}
              onCheckedChange={setRemoteOnly}
            />
            <Label htmlFor="remote-only" className="cursor-pointer">
              Remote only
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="tech-roles-only"
              checked={techRolesOnly}
              onCheckedChange={setTechRolesOnly}
            />
            <Label htmlFor="tech-roles-only" className="cursor-pointer">
              Developer &amp; tech roles
            </Label>
          </div>
        </CardContent>
      </Card>

      {failedProviders.length > 0 && (
        <div
          role="status"
          className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm"
        >
          Some job sources could not be reached:{" "}
          {failedProviders
            .map(
              ([source, status]) =>
                `${SOURCE_LABELS[source as JobSource]} (${status.error})`,
            )
            .join("; ")}
        </div>
      )}

      {isError ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <p className="font-medium">Job listings could not be loaded.</p>
            <p className="text-sm text-muted-foreground">
              {error instanceof Error ? error.message : "Please try again."}
            </p>
            <Button onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className="size-4" />
              {isFetching ? "Retrying..." : "Try again"}
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-52 rounded-xl" />
          ))}
        </div>
      ) : filteredJobs.length > 0 ? (
        <>
          <p className="text-sm text-muted-foreground">
            Showing {filteredJobs.length}{" "}
            {filteredJobs.length === 1 ? "job" : "jobs"}
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            {filteredJobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        </>
      ) : (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="font-medium">No matching jobs found.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try changing your search or filters.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
