/** A merchant writes one description. Its text is about the product, and a list of facts at its end, each
 *  opening in bold ("Weight: 1.4 kg"), is the table of specifications. */
interface Node {
  type?: string;
  text?: string;
  marks?: Array<{ type: string }>;
  content?: Node[];
}
export interface Spec {
  label: string;
  value: string;
}
export interface Described {
  about: { type: string; content: unknown[] } | null;
  specs: Spec[];
}

const isBold = (node: Node): boolean => (node.marks ?? []).some(({ type }) => type === 'bold');
const isPlain = (node: Node): boolean =>
  node.type === 'text' && (node.marks ?? []).every(({ type }) => type !== 'link');
const textOf = (nodes: Node[]): string => nodes.map(({ text }) => text ?? '').join('');

function specOf(item: Node): Spec | null {
  const [paragraph, ...rest] = item.content ?? [];
  if (paragraph?.type !== 'paragraph' || rest.length > 0) return null;
  const runs = paragraph.content ?? [];
  const bold = runs.findIndex((run) => !isBold(run));
  if (bold < 1 || !runs.every(isPlain)) return null;
  const label = textOf(runs.slice(0, bold)).trim().replace(/:$/, '').trim();
  const value = textOf(runs.slice(bold)).trim().replace(/^:\s*/, '');
  return label === '' || value === '' ? null : { label, value };
}

function specsOf(node: Node | undefined): Spec[] {
  if (node?.type !== 'bulletList') return [];
  const specs = (node.content ?? []).map(specOf);
  return specs.every((spec) => spec !== null) ? specs : [];
}

const isEmpty = (node: Node): boolean =>
  node.type === 'paragraph' && textOf(node.content ?? []).trim() === '';

export function describe(doc: { content?: unknown[] } | undefined, text: string): Described {
  const content = ((doc?.content ?? []) as Node[]).filter((node) => !isEmpty(node));
  if (content.length === 0) {
    const paragraph = { type: 'paragraph', content: [{ type: 'text', text }] };
    return { about: text.trim() === '' ? null : { type: 'doc', content: [paragraph] }, specs: [] };
  }
  const specs = specsOf(content.at(-1));
  const about = specs.length > 0 ? content.slice(0, -1) : content;
  return { about: about.length > 0 ? { type: 'doc', content: about } : null, specs };
}
