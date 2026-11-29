function validateVideogame(videogame) {
  if (
    !videogame ||
    !Number.isSafeInteger(videogame.id) ||
    videogame.id < 1 ||
    typeof videogame.name !== "string" ||
    typeof videogame.slug !== "string" ||
    typeof videogame.isActive !== "boolean"
  ) {
    throw new Error("The videogames endpoint returned an invalid game.");
  }
  return videogame;
}

export async function fetchVideogames(fetchImplementation = globalThis.fetch) {
  const response = await fetchImplementation("/videogames");
  if (!response.ok) {
    throw new Error(`Could not load videogames (HTTP ${response.status}).`);
  }
  const videogames = await response.json();
  if (!Array.isArray(videogames)) {
    throw new Error("The videogames endpoint returned an invalid response.");
  }
  return videogames.map(validateVideogame);
}

export async function updateVideogame(id, isActive, fetchImplementation = globalThis.fetch) {
  const response = await fetchImplementation(`/videogames/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ isActive }),
  });
  if (!response.ok) {
    throw new Error(`Could not update videogame (HTTP ${response.status}).`);
  }
  const videogame = validateVideogame(await response.json());
  if (videogame.id !== id || videogame.isActive !== isActive) {
    throw new Error("The videogames endpoint returned an unexpected update.");
  }
  return videogame;
}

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
