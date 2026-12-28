const CJK_CHAR_REGEX =
  /[\u3040-\u309F\u30A0-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF66-\uFF9F]/;

const TRACK_EXT_REGEX =
  /\.(mp3|wav|flac|m4a|aac|ogg|opus|wma|lrc|vtt|srt|ass|txt|pdf|jpg|jpeg|png|webp|gif|mp4|mkv|webm|avi|zip|rar|7z)$/i;

export function hasJapaneseOrChinese(text: string): boolean {
  return CJK_CHAR_REGEX.test(text);
}

/**
 * Determines whether a string should be sent for translation based on
 * non-emptiness and the optional CJK-only filter.
 */
export function shouldTranslateText(
  text: string | null | undefined,
  cjkOnly: boolean,
): boolean {
  if (text == null) {
    return false;
  }
  const trimmed = text.trim();
  if (!trimmed) {
    return false;
  }
  return cjkOnly ? hasJapaneseOrChinese(trimmed) : true;
}

/**
 * Splits a track or asset filename into its translatable stem and preserved
 * extension when it ends with a known media/subtitle/archive/document extension.
 */
export function splitTrackFilename(name: string): { stem: string; ext: string } {
  const match = TRACK_EXT_REGEX.exec(name);
  if (match && match.index > 0) {
    return {
      stem: name.slice(0, match.index),
      ext: match[0],
    };
  }
  return {
    stem: name,
    ext: "",
  };
}
