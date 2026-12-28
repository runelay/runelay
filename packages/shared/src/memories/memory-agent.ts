export const AGENTS_FOLDER = "Agentes";

export const agentKey = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const agentPath = (agent: string): [root: string, name: string] => {
  const slash = agent.indexOf("/");
  return slash < 0 ? [AGENTS_FOLDER, agent.trim()] : [agent.slice(0, slash).trim(), agent.slice(slash + 1).trim()];
};

export const agentMemorySlug = ({ slug, agent }: { slug: string; agent?: string }) => {
  if (agent === undefined) return slug;
  const prefix = `${agentKey(agent)}-`;
  return slug.startsWith(prefix) ? slug : `${prefix}${slug}`;
};
