// Shared by the backend (saved transcript) and the desktop app (live
// transcript), so both build a line of transcript from its words the same way.

// Japanese and Chinese letters: kanji/hanzi, hiragana, katakana and the long
// vowel mark ー (which Unicode files under both kana, not either one).
const HAN_OR_KANA = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u30fc]/u;
const HAN_OR_KANA_ALL = new RegExp(HAN_OR_KANA.source, "gu");

export function hasHanOrKana(text: string): boolean {
  return HAN_OR_KANA.test(text);
}

export function countHanOrKana(text: string): number {
  return text.match(HAN_OR_KANA_ALL)?.length ?? 0;
}

// Japanese and Chinese are written without spaces between words, and the
// transcriber returns them as short pieces (本日 / は / お / 時間). On top of the
// letters: the CJK punctuation block (、。「」), the katakana block's marks (・ ー)
// and the full-width forms (ＡＩ, ６００).
const NO_SPACE_SCRIPT =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\u30a0-\u30ff\uff00-\uffef]/u;

function isNoSpaceScript(char: string): boolean {
  return NO_SPACE_SCRIPT.test(char);
}

function isSpacedLetter(char: string): boolean {
  return /\p{L}/u.test(char) && !isNoSpaceScript(char);
}

// The space to put between two pieces of text: one, unless Japanese/Chinese
// meets Japanese/Chinese, a digit or a symbol. Letters from spaced scripts
// (English, Korean) keep a space on either side, as in the transcriber's own
// text ("東京の IT 企業"). Also joins UI sentences: "請求されます。これは…".
export function wordGap(before: string, after: string): "" | " " {
  const left = Array.from(before).at(-1) ?? "";
  const right = Array.from(after)[0] ?? "";
  if (!left || !right) return "";
  if (isNoSpaceScript(left)) return isSpacedLetter(right) ? " " : "";
  if (isNoSpaceScript(right)) return isSpacedLetter(left) ? " " : "";
  return " ";
}

export function joinTranscriptWords(texts: readonly string[]): string {
  let line = "";
  for (const raw of texts) {
    const word = raw.trim();
    if (word) line += wordGap(line, word) + word;
  }
  return line;
}

// Full-width letters, digits and punctuation (ＡＩ, ６００) and the ideographic
// space become their ordinary forms, one character for one, so a match found on
// the folded text sits at the same place in the original.
export function foldWidth(text: string): string {
  return text.replace(/[\uff01-\uff5e\u3000]/g, (char) =>
    char === "\u3000" ? " " : String.fromCharCode(char.charCodeAt(0) - 0xfee0)
  );
}
