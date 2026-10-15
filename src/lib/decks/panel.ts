// Wire types for the decklist control panel — the saved-deck store the tool
// page edits and the stream render page polls. Browser-safe: types only, the
// fs-touching store lives in the API route.

/** A deck saved in the panel, everything needed to reproduce its plate. */
export interface SavedDeck {
  name: string;
  /** The paste text — the same source of truth the editor uses. */
  list: string;
  transparent: boolean;
  showSideboard: boolean;
  savedAt: number;
}

/** What the stable OBS URL is currently showing. */
export interface LiveState {
  name: string;
  list: string;
  transparent: boolean;
  showSideboard: boolean;
  /** Bumped on every push — the render page polls and swaps on change. */
  updatedAt: number;
}

export interface PanelState {
  decks: SavedDeck[];
  live: LiveState | null;
}
