// These local derivatives preserve the accepted atlas artwork. Publication rights
// remain a final-launch checkpoint; a catalog release must explicitly select one.
const games = ["mlbb", "wow", "lol", "valorant", "dota", "wildrift"] as const;

/** The bundled game artwork a source points to, or null for uploaded art. */
export function builtInGame(source: string) {
  for (const id of games) {
    const extension = id === "valorant" ? "png" : "jpg";
    if (source === `/catalog-assets/game-${id}-1536.${extension}`)
      return { id, extension };
  }
  return null;
}

export function cardArtwork(source: string) {
  return builtInGame(source) ? source.replace("-1536.", "-640.") : source;
}
