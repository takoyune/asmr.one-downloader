import { describe, expect, it } from "vitest";
import { sortActiveTransfers, type ProgressEvent } from "../ws";

describe("sortActiveTransfers", () => {
  it("always places aggregate work_progress bars before file_progress bars regardless of arrival order", () => {
    const raw: ProgressEvent[] = [
      { type: "file_progress", rj_id: "RJ398760", file_id: "09_track.wav", bytes: 50, total: 100 },
      { type: "work_progress", rj_id: "RJ398760", file_id: "Downloading RJ398760", bytes: 200, total: 1000 },
      { type: "file_progress", rj_id: "RJ398760", file_id: "01_track.wav", bytes: 80, total: 100 },
      { type: "file_progress", rj_id: "RJ398760", file_id: "done.wav", bytes: 100, total: 100 },
    ];

    const sorted = sortActiveTransfers(raw);
    expect(sorted).toHaveLength(3);
    expect(sorted.map((t) => t.type)).toEqual(["work_progress", "file_progress", "file_progress"]);
    expect(sorted.map((t) => t.file_id)).toEqual([
      "Downloading RJ398760",
      "01_track.wav",
      "09_track.wav",
    ]);
  });
});
