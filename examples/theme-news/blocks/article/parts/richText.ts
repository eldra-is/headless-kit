import type { RichTextRenderChild, RichTextRenderNode } from '@eldrajs/theme-vue';
import { h, type VNodeChild } from 'vue';

const isNode = (child: RichTextRenderChild): child is RichTextRenderNode =>
  typeof child !== 'string';

const draw = (child: RichTextRenderChild): VNodeChild =>
  isNode(child)
    ? h(child.tag, child.attrs, child.children.length > 0 ? child.children.map(draw) : undefined)
    : child;

/** The title an editor gives a picture in the text is its caption. */
function picture(image: RichTextRenderNode): VNodeChild {
  const { title, ...attrs } = image.attrs;
  return h('figure', [h('img', attrs), h('figcaption', String(title))]);
}

/** The last paragraph of a quote, after at least one more, is who said it. */
function quote(blockquote: RichTextRenderNode): VNodeChild {
  return h('figure', [
    h('blockquote', blockquote.children.slice(0, -1).map(draw)),
    h('figcaption', (blockquote.children.at(-1) as RichTextRenderNode).children.map(draw)),
  ]);
}

/** An article's text as a visitor reads it. */
export const drawArticle = (children: readonly RichTextRenderChild[]): VNodeChild[] =>
  children.map((child) => {
    if (!isNode(child)) return child;
    if (child.tag === 'img' && child.attrs.title) return picture(child);
    if (child.tag === 'blockquote' && child.children.length > 1) return quote(child);
    return draw(child);
  });
