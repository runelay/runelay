import { MEMORY_FOLDER_COLORS, type MemoryFolderColor, type MemoryGraphView } from "@runelay/shared";
import { useRouter } from "@tanstack/react-router";
import ForceGraph from "force-graph";
import { useCallback, useRef } from "react";
import { maskName, readNamesHidden, subscribeNamesHidden } from "@/lib/hidden-names";
import { GRAPH } from "@/modules/memory/constants/memory.constants";
import {
  buildGraph,
  endSlug,
  type GraphLink,
  type GraphNode,
  gravityForce,
  mix,
  readPalette,
  rgba,
  spotlightFolders,
} from "@/modules/memory/utils/memory-graph";

const TAU = Math.PI * 2;

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

interface GraphControls {
  highlight: () => void;
  zoomBy: (factor: number) => void;
  fit: () => void;
  spotlight: (folderId: string | null) => void;
}

const idleControls: GraphControls = {
  highlight: () => undefined,
  zoomBy: () => undefined,
  fit: () => undefined,
  spotlight: () => undefined,
};

const folderColors = (from: (color: MemoryFolderColor) => string) =>
  Object.fromEntries(MEMORY_FOLDER_COLORS.map((color) => [color, from(color)])) as Record<MemoryFolderColor, string>;

export const useMemoryGraph = (
  data: MemoryGraphView | undefined,
  foundSlugs: string[] | null,
  folderId: string | null,
) => {
  const router = useRouter();
  const foundRef = useRef<Set<string> | null>(null);
  const foundKey = foundSlugs?.join("\n") ?? null;
  const controlsRef = useRef<GraphControls>(idleControls);
  const spotRef = useRef(folderId);

  const attach = useCallback(
    (container: HTMLDivElement | null) => {
      if (!container || !data) return;
      const { nodes, links, neighbors } = buildGraph(data);
      const byDegree = [...nodes].sort((first, second) => second.degree - first.degree);
      const graph = new ForceGraph<GraphNode, GraphLink>(container);
      let palette = readPalette(container);
      let hidden = readNamesHidden();
      let hovered: string | null = null;
      let lit: string | null = null;
      let fade = 0;
      let initialFrame = true;
      let followViewport = true;
      let gesture = false;
      let fitEndsAt = 0;
      let resizeFrame = 0;
      let spot = spotlightFolders(data, spotRef.current);
      let colors = {
        node: "",
        strong: "",
        lifted: "",
        pinned: "",
        pinnedLit: "",
        surface: "",
        link: "",
        linkLit: "",
        linkDim: "",
        folder: folderColors(() => ""),
        folderLit: folderColors(() => ""),
      };

      const isLit = (slug: string) => lit !== null && (slug === lit || Boolean(neighbors.get(lit)?.has(slug)));
      const touches = (link: GraphLink) =>
        lit !== null && (endSlug(link.source) === lit || endSlug(link.target) === lit);
      const dimmed = () => 1 - fade * GRAPH.dim;
      const isFound = ({ slug }: GraphNode) => foundRef.current?.has(slug) ?? false;
      const inFolder = (node: GraphNode) => spot === null || spot.has(node.folderId);
      const inSpot = (node: GraphNode) => inFolder(node) && (foundRef.current === null || isFound(node));
      const spotAlpha = (node: GraphNode) => (inSpot(node) ? 1 : 1 - GRAPH.dim);
      const spotted = (link: GraphLink) =>
        (spot === null && foundRef.current === null) ||
        [link.source, link.target].some((end) => typeof end === "object" && inSpot(end));

      const drawNode = (node: GraphNode, ctx: CanvasRenderingContext2D) => {
        const glowing = isLit(node.slug);
        ctx.globalAlpha = (lit && !glowing ? dimmed() : 1) * spotAlpha(node);
        const lifted = (glowing && fade > 0) || isFound(node);
        const x = node.x ?? 0;
        const y = node.y ?? 0;
        if (node.color) ctx.fillStyle = (lifted ? colors.folderLit : colors.folder)[node.color];
        else ctx.fillStyle = lifted ? colors.lifted : colors.node;
        ctx.beginPath();
        ctx.arc(x, y, node.radius, 0, TAU);
        ctx.fill();
        if (node.pinned) {
          ctx.strokeStyle = lifted ? colors.pinnedLit : colors.pinned;
          ctx.lineWidth = GRAPH.pinnedRing;
          ctx.beginPath();
          ctx.arc(x, y, node.radius + GRAPH.pinnedRingGap, 0, TAU);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      };

      const redraw = () => graph.nodeCanvasObject(drawNode);

      const drawLabels = (ctx: CanvasRenderingContext2D, scale: number) => {
        const zoomAlpha = clamp((scale - GRAPH.labelZoomStart) / GRAPH.labelZoomRange);
        const labelled = (node: GraphNode) => isLit(node.slug) || isFound(node);
        const pool = zoomAlpha === 0 ? byDegree.filter(labelled) : byDegree;
        if (pool.length === 0) return;
        const litNode = lit ? pool.find((node) => node.slug === lit) : undefined;
        const candidates = litNode ? [litNode, ...pool.filter((node) => node !== litNode)] : pool;
        const start = graph.screen2GraphCoords(0, 0);
        const end = graph.screen2GraphCoords(graph.width(), graph.height());
        const height = GRAPH.labelSize / scale;
        const gap = GRAPH.labelGap / scale;
        const placed: Array<[number, number, number, number]> = [];
        ctx.font = `500 ${height}px ${palette.font}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = colors.strong;
        ctx.strokeStyle = colors.surface;
        ctx.lineWidth = GRAPH.labelHalo / scale;
        ctx.lineJoin = "round";
        for (const node of candidates) {
          const x = node.x ?? 0;
          const y = node.y ?? 0;
          if (x < start.x || x > end.x || y < start.y || y > end.y) continue;
          const glowing = isLit(node.slug);
          const shown = isFound(node) ? 1 : zoomAlpha;
          const alpha = (lit ? (glowing ? Math.max(shown, fade) : shown * dimmed()) : shown) * spotAlpha(node);
          if (alpha < 0.02) continue;
          const text = hidden ? maskName(node.name) : node.name;
          const half = ctx.measureText(text).width / 2 + gap;
          const top = y + node.radius + 2 / scale;
          const box: [number, number, number, number] = [x - half, top - gap, x + half, top + height + gap];
          if (placed.some(([left, up, right, down]) => box[0] < right && box[2] > left && box[1] < down && box[3] > up))
            continue;
          placed.push(box);
          ctx.globalAlpha = alpha * GRAPH.labelAlpha;
          ctx.strokeText(text, x, top);
          ctx.fillText(text, x, top);
        }
        ctx.globalAlpha = 1;
      };

      const stepFade = () => {
        if (hovered) lit = hovered;
        const target = hovered ? 1 : 0;
        fade += (target - fade) * GRAPH.fadeStep;
        if (Math.abs(target - fade) < 0.01) fade = target;
        else redraw();
        if (fade === 0) lit = null;
        const tint = mix(palette.node, palette.accent, GRAPH.pinnedTint);
        colors = {
          node: rgba(palette.node, GRAPH.nodeAlpha),
          strong: rgba(palette.strong, 1),
          pinned: rgba(tint, GRAPH.pinnedAlpha),
          lifted: rgba(palette.strong, GRAPH.liftedAlpha),
          pinnedLit: rgba(tint, 1),
          surface: rgba(palette.surface, 1),
          link: rgba(palette.strong, GRAPH.linkAlpha * (lit ? dimmed() : 1)),
          linkLit: rgba(palette.strong, GRAPH.linkAlpha + (GRAPH.linkLitAlpha - GRAPH.linkAlpha) * fade),
          linkDim: rgba(palette.strong, GRAPH.linkAlpha * (1 - GRAPH.dim)),
          folder: folderColors((color) => rgba(palette.folders[color], GRAPH.folderAlpha)),
          folderLit: folderColors((color) => rgba(palette.folders[color], 1)),
        };
      };

      const inset = () => Math.min(graph.width(), graph.height()) * GRAPH.fitInset;
      const takeControl = () => {
        initialFrame = false;
        followViewport = false;
      };
      const beginGesture = () => {
        gesture = true;
        return true;
      };
      const fit = () => {
        gesture = false;
        if (followViewport && performance.now() < fitEndsAt) return;
        initialFrame = false;
        followViewport = true;
        graph.zoomToFit(GRAPH.fitMs, inset());
        fitEndsAt = performance.now() + GRAPH.fitMs;
      };
      const fitAfterResize = () => {
        if (!followViewport || initialFrame) return;
        if (performance.now() < fitEndsAt) {
          resizeFrame = requestAnimationFrame(fitAfterResize);
          return;
        }
        graph.zoomToFit(0, inset());
      };
      const frameFound = () => {
        const [node, ...others] = nodes.filter(isFound);
        if (!node) return false;
        followViewport = false;
        if (others.length > 0) {
          graph.zoomToFit(GRAPH.focusMs, inset(), isFound);
          return true;
        }
        graph.centerAt(node.x, node.y, GRAPH.focusMs);
        graph.zoom(Math.max(graph.zoom(), GRAPH.focusZoom), GRAPH.focusMs);
        return true;
      };
      controlsRef.current = {
        highlight: () => {
          frameFound();
          redraw();
        },
        fit,
        zoomBy: (factor) => {
          takeControl();
          graph.zoom(graph.zoom() * factor, GRAPH.zoomMs);
        },
        spotlight: (folderId) => {
          spot = spotlightFolders(data, folderId);
          redraw();
        },
      };

      graph
        .width(container.clientWidth)
        .height(container.clientHeight)
        .nodeId("slug")
        .nodeLabel(() => "")
        .nodeCanvasObject(drawNode)
        .nodePointerAreaPaint((node, color, ctx) => {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(node.x ?? 0, node.y ?? 0, node.radius + GRAPH.hitPadding, 0, TAU);
          ctx.fill();
        })
        .linkColor((link) => (touches(link) ? colors.linkLit : spotted(link) ? colors.link : colors.linkDim))
        .linkWidth((link) => (touches(link) ? GRAPH.linkLitWidth : GRAPH.linkWidth))
        .autoPauseRedraw(true)
        .enableZoomInteraction(beginGesture)
        .enablePanInteraction(beginGesture)
        .onZoom(() => {
          if (gesture) takeControl();
        })
        .onZoomEnd(() => {
          gesture = false;
        })
        .onNodeDrag(takeControl)
        .minZoom(GRAPH.minZoom)
        .maxZoom(GRAPH.maxZoom)
        .cooldownTime(GRAPH.cooldownMs)
        .d3AlphaDecay(GRAPH.alphaDecay)
        .d3VelocityDecay(GRAPH.velocityDecay)
        .onRenderFramePre(stepFade)
        .onRenderFramePost(drawLabels)
        .onNodeHover((node) => {
          hovered = node?.slug ?? null;
          redraw();
        })
        .onNodeClick((node) => router.navigate({ to: "/memory/$slug", params: { slug: node.slug } }))
        .onEngineStop(() => {
          if (!initialFrame) return;
          initialFrame = false;
          if (!frameFound()) fit();
        })
        .graphData({ nodes, links });
      graph.d3Force("charge")?.strength(GRAPH.charge).distanceMax(GRAPH.chargeRange);
      graph.d3Force("link")?.distance(GRAPH.linkDistance);
      graph.d3Force("gravity", gravityForce(GRAPH.gravity));

      const resize = new ResizeObserver(([entry]) => {
        if (!entry) return;
        const { width, height } = entry.contentRect;
        if (!width || !height || (width === graph.width() && height === graph.height())) return;
        graph.width(width).height(height);
        cancelAnimationFrame(resizeFrame);
        fitAfterResize();
      });
      resize.observe(container);
      const theme = new MutationObserver(() => {
        palette = readPalette(container);
        redraw();
      });
      theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      const unsubscribe = subscribeNamesHidden(() => {
        hidden = readNamesHidden();
        redraw();
      });

      return () => {
        resize.disconnect();
        cancelAnimationFrame(resizeFrame);
        theme.disconnect();
        unsubscribe();
        controlsRef.current = idleControls;
        graph._destructor();
        container.replaceChildren();
      };
    },
    [data, router],
  );

  const highlight = useCallback(
    (node: HTMLElement | null) => {
      if (!node) return;
      foundRef.current = foundKey === null ? null : new Set(foundKey.split("\n"));
      controlsRef.current.highlight();
    },
    [foundKey],
  );

  const spotlight = useCallback(
    (node: HTMLElement | null) => {
      if (!node || spotRef.current === folderId) return;
      spotRef.current = folderId;
      controlsRef.current.spotlight(folderId);
    },
    [folderId],
  );

  return {
    attach,
    highlight,
    fit: () => controlsRef.current.fit(),
    spotlight,
    zoomIn: () => controlsRef.current.zoomBy(GRAPH.zoomStep),
    zoomOut: () => controlsRef.current.zoomBy(1 / GRAPH.zoomStep),
  };
};
