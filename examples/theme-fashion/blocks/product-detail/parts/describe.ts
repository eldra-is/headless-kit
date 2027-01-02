/** A product's description, which the merchant writes in one field: what stands before its first heading is
 *  read at once, and every part with a heading is folded up under it. */
interface RichNode {
  type: string;
  text?: string;
  content?: RichNode[];
}
export interface DescriptionPart {
  title: string;
  doc: { type: 'doc'; content: RichNode[] };
}

const textOf = ({ text, content }: RichNode): string =>
  text ?? (content ?? []).map(textOf).join('');

export function describe(
  doc: { type: string; content?: unknown[] } | undefined,
  plain: string
): { about: DescriptionPart['doc'] | null; parts: DescriptionPart[] } {
  const nodes = (doc?.content ?? []) as RichNode[];
  if (nodes.length === 0) {
    const text = plain.trim();
    const paragraph = { type: 'paragraph', content: [{ type: 'text', text }] };
    return { about: text === '' ? null : { type: 'doc', content: [paragraph] }, parts: [] };
  }
  const about: RichNode[] = [];
  const parts: DescriptionPart[] = [];
  for (const node of nodes) {
    const title = node.type === 'heading' ? textOf(node).trim() : '';
    if (title !== '') parts.push({ title, doc: { type: 'doc', content: [] } });
    else (parts.at(-1)?.doc.content ?? about).push(node);
  }
  return {
    about: about.length > 0 ? { type: 'doc', content: about } : null,
    parts: parts.filter(({ doc: { content } }) => content.length > 0),
  };
}
