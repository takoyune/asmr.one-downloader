import { describe, expect, it } from "vitest";
import {
  collectLeafPaths,
  flattenTreeByType,
  getParentFolderLabel,
  normalizeRelPath,
} from "../trackUtils";
import type { WorkFileNode } from "../api";
import type { TrackItem as SelectorTrackItem } from "@/components/download/TrackTreeSelector";

describe("trackUtils", () => {
  it("normalizes relative paths and extracts parent folder labels", () => {
    expect(normalizeRelPath("./WAV\\Track01.wav")).toBe("WAV/Track01.wav");
    expect(getParentFolderLabel("/MP3/01.mp3")).toBe("MP3");
    expect(getParentFolderLabel("single.mp3")).toBeUndefined();
  });

  it("collects selective leaf paths filtered by media type", () => {
    const tree: SelectorTrackItem[] = [
      {
        id: "folder-1",
        title: "Audio",
        type: "folder",
        save_path: "Audio",
        level: 0,
        children: [
          { id: "a1", title: "01.mp3", type: "audio", save_path: "Audio/01.mp3", level: 1 },
          { id: "t1", title: "note.txt", type: "text", save_path: "Audio/note.txt", level: 1 },
        ],
      },
    ];

    expect(Array.from(collectLeafPaths(tree))).toEqual(["Audio/01.mp3", "Audio/note.txt"]);
    expect(Array.from(collectLeafPaths(tree, "audio"))).toEqual(["Audio/01.mp3"]);
  });

  it("flattens nested WorkFileNode trees by file type", () => {
    const nodes: WorkFileNode[] = [
      {
        name: "Folder",
        rel_path: "Folder",
        type: "folder",
        children: [
          { name: "track.flac", rel_path: "Folder/track.flac", type: "audio" },
          { name: "cover.png", rel_path: "Folder/cover.png", type: "image" },
        ],
      },
    ];

    expect(flattenTreeByType(nodes, "audio").map((n) => n.name)).toEqual(["track.flac"]);
    expect(flattenTreeByType(nodes, "image").map((n) => n.name)).toEqual(["cover.png"]);
  });
});
