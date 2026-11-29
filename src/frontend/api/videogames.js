export async function fetchActiveVideogames(fetchImplementation = globalThis.fetch) {
  const response = await fetchImplementation("/videogames");
  if (!response.ok) {
    throw new Error(`Could not load videogames (HTTP ${response.status}).`);
  }

  const videogames = await response.json();
  if (!Array.isArray(videogames)) {
    throw new Error("The videogames endpoint returned an invalid response.");
  }

  return videogames
    .filter((videogame) => videogame?.isActive === true)
    .map((videogame) => {
      if (
        typeof videogame.slug !== "string" ||
        typeof videogame.name !== "string"
      ) {
        throw new Error("The videogames endpoint returned an invalid active game.");
      }

      return { id: videogame.slug, label: videogame.name };
    });
}
