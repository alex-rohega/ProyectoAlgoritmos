// Lexical highlighting only. Tokens are always rendered as React text nodes.
const pattern =
  /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|^\s*#[^\n]*|\b(?:namespace|using|struct|class|const|auto|void|bool|int|double|long|float|char|if|else|for|while|return|true|false|nullptr|static|inline|throw|try|catch|sizeof|switch|case|break|public|private|template|typename|include)\b|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/gm;
export function cppTokens(source: string) {
  let position = 0;
  const tokens: { text: string; kind: string }[] = [];
  for (const match of source.matchAll(pattern)) {
    if (match.index > position)
      tokens.push({ text: source.slice(position, match.index), kind: "plain" });
    const text = match[0];
    tokens.push({
      text,
      kind:
        text.startsWith("//") || text.startsWith("/*")
          ? "comment"
          : text.startsWith('"') || text.startsWith("'")
            ? "string"
            : text.trimStart().startsWith("#")
              ? "directive"
              : /^\d/.test(text)
                ? "number"
                : "keyword",
    });
    position = match.index + text.length;
  }
  if (position < source.length)
    tokens.push({ text: source.slice(position), kind: "plain" });
  return tokens;
}
export function highlightedLines(source: string) {
  const lines: { text: string; kind: string }[][] = [[]];
  for (const token of cppTokens(source)) {
    token.text.split("\n").forEach((text, i) => {
      if (i) lines.push([]);
      if (text) lines[lines.length - 1].push({ text, kind: token.kind });
    });
  }
  return lines;
}
