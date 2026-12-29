import { Checkbox } from "@/components/ui/checkbox";
import { formatBytes } from "@/lib/format";
import { Folder, FileAudio, FileImage, FileText, FileVideo, File } from "@phosphor-icons/react";

export interface TrackItem {
  id: string;
  title: string;
  type: "folder" | "audio" | "image" | "text" | "video" | "other";
  url?: string;
  size?: number;
  save_path: string;
  level: number;
  children?: TrackItem[];
}

interface TrackTreeSelectorProps {
  tracks?: TrackItem[];
  tree?: TrackItem[];
  selectedPaths: Set<string>;
  onSelectionChange: (selected: Set<string>) => void;
}

function shiftTrackLevels(items: TrackItem[], delta: number): TrackItem[] {
  return items.map((item) => ({
    ...item,
    level: item.level + delta,
    children: item.children ? shiftTrackLevels(item.children, delta) : undefined,
  }));
}

export function TrackTreeSelector({
  tracks,
  tree,
  selectedPaths,
  onSelectionChange,
}: TrackTreeSelectorProps) {
  const activeTree = tree ?? tracks ?? [];
  const wrappedTree: TrackItem[] =
    activeTree.length > 0
      ? [
          {
            id: "__root__",
            title: "Root",
            type: "folder",
            save_path: "",
            level: 0,
            children: shiftTrackLevels(activeTree, 1),
          },
        ]
      : [];

  const getIcon = (type: TrackItem["type"]) => {
    switch (type) {
      case "folder":
        return <Folder className="text-accent" size={16} weight="fill" />;
      case "audio":
        return <FileAudio className="text-accent-cool" size={16} />;
      case "image":
        return <FileImage className="text-success" size={16} />;
      case "text":
        return <FileText className="text-accent" size={16} />;
      case "video":
        return <FileVideo className="text-error" size={16} />;
      default:
        return <File className="text-muted" size={16} />;
    }
  };

  const getLeafPaths = (item: TrackItem): string[] => {
    if (item.type !== "folder" || !item.children) {
      return [item.save_path];
    }
    return item.children.flatMap(getLeafPaths);
  };

  const handleToggle = (item: TrackItem, checked: boolean) => {
    const newSelection = new Set(selectedPaths);
    const leaves = getLeafPaths(item);
    leaves.forEach((p) => {
      if (checked) newSelection.add(p);
      else newSelection.delete(p);
    });
    onSelectionChange(newSelection);
  };

  const renderItem = (item: TrackItem, idx: number) => {
    const leaves = getLeafPaths(item);
    const selectedCount = leaves.filter((p) => selectedPaths.has(p)).length;

    const isChecked = selectedCount === leaves.length && leaves.length > 0;
    const isIndeterminate = selectedCount > 0 && selectedCount < leaves.length;
    const nodeKey = `${item.id || "node"}::${item.save_path || item.title}::${idx}`;

    return (
      <div key={nodeKey} className="flex flex-col">
        <div
          role="button"
          tabIndex={0}
          aria-pressed={isChecked}
          onClick={() => handleToggle(item, !isChecked)}
          onKeyDown={(e) => {
            if (e.target instanceof Element && e.target.closest('[role="checkbox"], button')) {
              return;
            }
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleToggle(item, !isChecked);
            }
          }}
          className="flex items-center gap-2 py-1.5 px-2 hover:bg-surface rounded-md cursor-pointer group transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          style={{ paddingLeft: `${item.level * 1.5 + 0.5}rem` }}
        >
          <div onClick={(e) => e.stopPropagation()} className="flex items-center">
            <Checkbox
              checked={isChecked}
              indeterminate={isIndeterminate}
              aria-label={`Select ${item.title}`}
              onCheckedChange={(checked) => handleToggle(item, checked === true)}
              className="border-border data-[checked]:bg-accent data-[checked]:border-accent data-[indeterminate]:bg-accent data-[indeterminate]:border-accent"
            />
          </div>
          {getIcon(item.type)}
          <span className="text-sm font-medium truncate flex-1 font-mono text-text">
            {item.title}
          </span>
          {item.type !== "folder" && item.size ? (
            <span className="text-xs text-muted-foreground font-mono opacity-75 group-hover:opacity-100 transition-opacity">
              {formatBytes(item.size)}
            </span>
          ) : null}
        </div>
        {item.children && item.children.length > 0 && (
          <div className="flex flex-col">
            {item.children.map((child, childIdx) => renderItem(child, childIdx))}
          </div>
        )}
      </div>
    );
  };

  const totalLeaves = activeTree.flatMap(getLeafPaths).length;

  return (
    <div className="flex flex-col border border-border rounded-md bg-bg overflow-hidden h-full min-h-0">
      <div className="shrink-0 flex items-center justify-between px-4 py-2 bg-surface border-b border-border text-xs font-mono text-muted">
        <span>TRACK HIERARCHY</span>
        <span>
          {selectedPaths.size} / {totalLeaves} FILES SELECTED
        </span>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-2">
        <div className="flex flex-col gap-0.5">
          {wrappedTree.map((node, idx) => renderItem(node, idx))}
        </div>
      </div>
    </div>
  );
}
