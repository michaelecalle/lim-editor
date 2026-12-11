// 11/12 — Écriture DIRECTE navigateur → GitHub (lim-logs), sans passer par une fonction
// Vercel : ces fonctions refusent tout corps > 4,5 Mo (413 avant exécution), ce qui
// bloquait le dépôt du Guia BSN (5–6 Mo). L'API GitHub « contents » accepte jusqu'à 100 Mo.
// Jeton : VITE_LIM_LOGS_TOKEN = clé fine-grained « LIM logs », limitée au SEUL dépôt
// lim-logs (lecture/écriture du contenu) — la même que VITE_GITHUB_LOG_TOKEN de LIM2.
// Ne JAMAIS y mettre la clé de l'éditeur (accès LIM2 + lim-editor).

const OWNER = "michaelecalle";
const REPO = "lim-logs";

function token(): string {
  const t = (import.meta.env.VITE_LIM_LOGS_TOKEN as string | undefined)?.trim();
  if (!t) throw new Error("Clé lim-logs absente (VITE_LIM_LOGS_TOKEN) — dépôt impossible.");
  return t;
}

function url(path: string): string {
  return `https://api.github.com/repos/${OWNER}/${REPO}/contents/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

async function currentSha(path: string): Promise<string | undefined> {
  const res = await fetch(`${url(path)}?t=${Date.now()}`, {
    headers: { Authorization: `Bearer ${token()}` },
    cache: "no-store",
  });
  if (res.status === 404) return undefined; // première publication
  if (!res.ok) throw new Error(`GitHub (lecture ${path}) : HTTP ${res.status}`);
  const j = await res.json();
  return typeof j?.sha === "string" ? j.sha : undefined;
}

/** Écrit (ou écrase) `path` dans lim-logs avec un contenu déjà encodé en base64. */
export async function putLimLogsFile(path: string, base64: string, message: string): Promise<void> {
  const sha = await currentSha(path);
  const res = await fetch(url(path), {
    method: "PUT",
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message, content: base64, ...(sha ? { sha } : {}) }),
  });
  if (!res.ok) {
    let detail = "";
    try {
      detail = (await res.json())?.message ?? "";
    } catch {
      /* corps non JSON */
    }
    throw new Error(`GitHub (écriture ${path}) : HTTP ${res.status}${detail ? ` — ${detail}` : ""}`);
  }
}

/** Texte UTF-8 → base64 (pour l'index JSON des pages). */
export function textToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}
