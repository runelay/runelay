import { attempt, fail, ok, type Result } from "@runelay/shared";
import { z } from "zod";
import { GOOGLE_API } from "@/modules/google/constants/google.constants";
import type { GoogleApi, GoogleRawResponse } from "@/modules/google/types/google.types";
import { googleFetch } from "@/modules/google/utils/google-fetch";
import { defineGoogleTool } from "@/modules/google/utils/google-tool";
import { MAX_RESPONSE_BYTES } from "@/modules/sources/constants/network.constants";

const READ_SCOPE = "Scope: youtube.readonly.";

const WRITE_SCOPE = "Scope: youtube.force-ssl.";

const VIDEO_PARTS = "snippet,statistics,status,contentDetails";

const PRIVACY = ["private", "unlisted", "public"] as const;

const ANALYTICS_METRICS = [
  "views",
  "estimatedMinutesWatched",
  "averageViewDuration",
  "subscribersGained",
  "subscribersLost",
  "likes",
  "dislikes",
  "comments",
  "shares",
  "annotationClickThroughRate",
  "cardClickRate",
  "videosAddedToPlaylists",
] as const;

const pageToken = z.string().optional();

const maxResults = (max: number, fallback: number) => z.number().int().min(1).max(max).default(fallback);

interface Page {
  items?: unknown[];
  nextPageToken?: string;
}

interface Channel {
  contentDetails?: { relatedPlaylists?: { uploads?: string } };
}

interface Video {
  snippet?: Record<string, unknown>;
  status?: Record<string, unknown>;
}

const defined = (value: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined));

const url = (path: string) => `${GOOGLE_API.youtube}/${path}`;

const page = async (request: Promise<Result<Page>>) => {
  const data = await request;
  if (data.error) return data;
  return ok({ items: data.data.items ?? [], nextPageToken: data.data.nextPageToken ?? null });
};

const first = async <T>(request: Promise<Result<{ items?: T[] }>>, missing: string): Promise<Result<T>> => {
  const data = await request;
  if (data.error) return data;
  const item = data.data.items?.[0];
  return item ? ok(item) : fail("TOOL_FAILED", missing);
};

const channel = (api: GoogleApi) =>
  first<Channel>(
    api({ url: url("channels"), query: { part: "snippet,statistics,contentDetails", mine: true } }),
    "YouTube: nenhum canal nesta conta.",
  );

const findVideo = (api: GoogleApi, videoId: string, part: string) =>
  first<Video>(api({ url: url("videos"), query: { part, id: videoId } }), "YouTube: vídeo não encontrado.");

const download = async (address: string): Promise<Result<{ bytes: Uint8Array; mimeType: string | null }>> => {
  const response = await attempt(() => googleFetch(address), "TOOL_FAILED");
  if (response.error) return response;
  if (!response.data.ok) return fail("TOOL_FAILED", `Não foi possível baixar o vídeo: HTTP ${response.data.status}`);
  const tooBig = fail("INVALID_INPUT", `O vídeo passou do limite de ${MAX_RESPONSE_BYTES} bytes.`);
  if (Number(response.data.headers.get("content-length")) > MAX_RESPONSE_BYTES) {
    await response.data.body?.cancel();
    return tooBig;
  }
  const bytes = new Uint8Array(await response.data.arrayBuffer());
  if (bytes.byteLength > MAX_RESPONSE_BYTES) return tooBig;
  const mimeType = response.data.headers.get("content-type")?.split(";")[0]?.trim() ?? null;
  return ok({ bytes, mimeType });
};

const isGoogleApiAddress = (location: string) => {
  const parsed = URL.parse(location);
  if (parsed?.protocol !== "https:") return false;
  return parsed.hostname === "googleapis.com" || parsed.hostname.endsWith(".googleapis.com");
};

export const youtubeTools = [
  defineGoogleTool({
    name: "get_channel",
    description: `Read the connected YouTube channel: id, title, description, statistics and the uploads playlist id. ${READ_SCOPE}`,
    input: z.object({}),
    run: (api) => channel(api),
  }),
  defineGoogleTool({
    name: "list_videos",
    description: `List videos from the channel uploads playlist, newest first. Paginate with pageToken. ${READ_SCOPE}`,
    input: z.object({ pageToken, maxResults: maxResults(50, 25) }),
    run: async (api, { pageToken, maxResults }) => {
      const found = await channel(api);
      if (found.error) return found;
      const uploads = found.data.contentDetails?.relatedPlaylists?.uploads;
      if (!uploads) return fail("TOOL_FAILED", "YouTube: o canal não tem playlist de envios.");
      return page(
        api({
          url: url("playlistItems"),
          query: { part: "snippet,contentDetails,status", playlistId: uploads, maxResults, pageToken },
        }),
      );
    },
  }),
  defineGoogleTool({
    name: "get_video",
    description: `Read one video by id, including snippet, statistics, status and contentDetails. ${READ_SCOPE}`,
    input: z.object({ videoId: z.string().min(1) }),
    run: (api, { videoId }) => findVideo(api, videoId, VIDEO_PARTS),
  }),
  defineGoogleTool({
    name: "search",
    description: `Search YouTube. This call costs 100 quota units. Prefer youtube_list_videos for the connected channel. ${READ_SCOPE}`,
    input: z.object({
      q: z.string().min(1),
      pageToken,
      maxResults: maxResults(50, 10),
      type: z.enum(["video", "channel", "playlist"]).optional(),
      channelId: z.string().min(1).optional(),
    }),
    run: (api, { q, pageToken, maxResults, type, channelId }) =>
      page(api({ url: url("search"), query: { part: "snippet", q, maxResults, pageToken, type, channelId } })),
  }),
  defineGoogleTool({
    name: "upload_video",
    description:
      "Upload a video with a resumable YouTube upload. privacyStatus is required: private, unlisted or public. Confirm the content follows the YouTube Community Guidelines before uploading. Send the file as videoUrl or as base64 in videoBase64. Scope: youtube.upload.",
    input: z
      .object({
        title: z.string().min(1),
        privacyStatus: z.enum(PRIVACY).describe("Required. The user chooses private, unlisted or public."),
        description: z.string().optional(),
        tags: z.array(z.string()).optional(),
        categoryId: z.string().min(1).optional(),
        videoUrl: z
          .url({ protocol: /^https$/ })
          .optional()
          .describe("HTTPS URL of the video file."),
        videoBase64: z.base64().min(1).optional().describe("Video bytes encoded as base64."),
        mimeType: z.string().min(1).default("video/mp4"),
      })
      .refine(
        ({ videoUrl, videoBase64 }) => Boolean(videoUrl) !== Boolean(videoBase64),
        "Envie videoUrl ou videoBase64, não os dois.",
      ),
    run: async (api, { title, privacyStatus, description, tags, categoryId, videoUrl, videoBase64, mimeType }) => {
      let bytes: Uint8Array;
      let type = mimeType;
      if (videoUrl) {
        const fetched = await download(videoUrl);
        if (fetched.error) return fetched;
        bytes = fetched.data.bytes;
        if (mimeType === "video/mp4" && fetched.data.mimeType?.startsWith("video/")) type = fetched.data.mimeType;
      } else {
        bytes = Buffer.from(videoBase64 ?? "", "base64");
      }
      const started = await api<GoogleRawResponse>({
        url: GOOGLE_API.youtubeUpload,
        method: "POST",
        query: { uploadType: "resumable", part: "snippet,status" },
        json: { snippet: { title, description, tags, categoryId }, status: { privacyStatus } },
        headers: { "x-upload-content-type": type, "x-upload-content-length": String(bytes.byteLength) },
        raw: true,
      });
      if (started.error) return started;
      const location = started.data.location;
      if (!location || !isGoogleApiAddress(location)) {
        return fail("TOOL_FAILED", "YouTube: o envio não devolveu um endereço do Google.");
      }
      return api({ url: location, method: "PUT", contentType: type, body: bytes });
    },
  }),
  defineGoogleTool({
    name: "update_video",
    description: `Update a video title, description, tags, categoryId or privacyStatus. ${WRITE_SCOPE}`,
    input: z.object({
      videoId: z.string().min(1),
      title: z.string().min(1).optional(),
      description: z.string().optional(),
      tags: z.array(z.string()).optional(),
      categoryId: z.string().min(1).optional(),
      privacyStatus: z.enum(PRIVACY).optional(),
    }),
    run: async (api, { videoId, title, description, tags, categoryId, privacyStatus }) => {
      const current = await findVideo(api, videoId, "snippet,status");
      if (current.error) return current;
      return api({
        url: url("videos"),
        method: "PUT",
        query: { part: "snippet,status" },
        json: {
          id: videoId,
          snippet: { ...current.data.snippet, ...defined({ title, description, tags, categoryId }) },
          status: { ...current.data.status, ...defined({ privacyStatus }) },
        },
      });
    },
  }),
  defineGoogleTool({
    name: "list_playlists",
    description: `List playlists of the connected channel. Paginate with pageToken. ${READ_SCOPE}`,
    input: z.object({ pageToken, maxResults: maxResults(50, 25) }),
    run: (api, { pageToken, maxResults }) =>
      page(
        api({
          url: url("playlists"),
          query: { part: "snippet,status,contentDetails", mine: true, maxResults, pageToken },
        }),
      ),
  }),
  defineGoogleTool({
    name: "create_playlist",
    description: `Create a playlist on the connected channel. privacyStatus defaults to private. ${WRITE_SCOPE}`,
    input: z.object({
      title: z.string().min(1),
      description: z.string().optional(),
      privacyStatus: z.enum(PRIVACY).default("private"),
    }),
    run: (api, { title, description, privacyStatus }) =>
      api({
        url: url("playlists"),
        method: "POST",
        query: { part: "snippet,status" },
        json: { snippet: { title, description }, status: { privacyStatus } },
      }),
  }),
  defineGoogleTool({
    name: "add_to_playlist",
    description: `Add a video to a playlist. ${WRITE_SCOPE}`,
    input: z.object({
      playlistId: z.string().min(1),
      videoId: z.string().min(1),
      position: z.number().int().min(0).max(10_000).optional(),
    }),
    run: (api, { playlistId, videoId, position }) =>
      api({
        url: url("playlistItems"),
        method: "POST",
        query: { part: "snippet" },
        json: { snippet: { playlistId, resourceId: { kind: "youtube#video", videoId }, position } },
      }),
  }),
  defineGoogleTool({
    name: "list_comment_threads",
    description: `List comment threads for a videoId, or all threads related to a channel. Pass videoId or allThreadsRelatedToChannelId. ${READ_SCOPE}`,
    input: z
      .object({
        videoId: z.string().min(1).optional(),
        allThreadsRelatedToChannelId: z.string().min(1).optional(),
        pageToken,
        maxResults: maxResults(100, 20),
      })
      .refine(
        ({ videoId, allThreadsRelatedToChannelId }) => Boolean(videoId || allThreadsRelatedToChannelId),
        "Envie videoId ou allThreadsRelatedToChannelId.",
      ),
    run: (api, { videoId, allThreadsRelatedToChannelId, pageToken, maxResults }) =>
      page(
        api({
          url: url("commentThreads"),
          query: { part: "snippet,replies", maxResults, pageToken, videoId, allThreadsRelatedToChannelId },
        }),
      ),
  }),
  defineGoogleTool({
    name: "reply_comment",
    description: `Reply to a comment thread. parentId is the top-level comment id. ${WRITE_SCOPE}`,
    input: z.object({ parentId: z.string().min(1), text: z.string().min(1) }),
    run: (api, { parentId, text }) =>
      api({
        url: url("comments"),
        method: "POST",
        query: { part: "snippet" },
        json: { snippet: { parentId, textOriginal: text } },
      }),
  }),
  defineGoogleTool({
    name: "channel_analytics",
    description:
      "Read YouTube Analytics for the connected channel. Returns only metrics YouTube provides. dimensions is day or video. Scope: yt-analytics.readonly.",
    input: z.object({
      startDate: z.iso.date().describe("YYYY-MM-DD"),
      endDate: z.iso.date().describe("YYYY-MM-DD"),
      metrics: z
        .array(z.enum(ANALYTICS_METRICS))
        .min(1)
        .default(["views", "estimatedMinutesWatched", "subscribersGained", "likes"]),
      dimensions: z.enum(["day", "video"]).default("day"),
      maxResults: z.number().int().min(1).max(200).optional(),
    }),
    run: (api, { startDate, endDate, metrics, dimensions, maxResults }) =>
      api({
        url: GOOGLE_API.youtubeAnalytics,
        query: { ids: "channel==MINE", startDate, endDate, metrics: metrics.join(","), dimensions, maxResults },
      }),
  }),
];
