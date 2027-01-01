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

const isParagraph = (child: RichTextRenderChild): child is RichTextRenderNode =>
  isNode(child) && child.tag === 'p';
const isEmpty = (child: RichTextRenderChild): boolean =>
  isNode(child)
    ? child.tag === 'br' || (isParagraph(child) && child.children.every(isEmpty))
    : child.trim() === '';

/** The last paragraph of a quote, after something else, is who said it. */
function quote(blockquote: RichTextRenderNode): VNodeChild {
  const content = blockquote.children.slice(
    0,
    blockquote.children.findLastIndex((child) => !isEmpty(child)) + 1
  );
  const last = content.at(-1);
  if (content.length < 2 || last === undefined || !isParagraph(last))
    return h('blockquote', content.map(draw));
  return h('figure', [
    h('blockquote', content.slice(0, -1).map(draw)),
    h('figcaption', last.children.map(draw)),
  ]);
}

/** An article's text as a visitor reads it. */
export const drawArticle = (children: readonly RichTextRenderChild[]): VNodeChild[] =>
  children.map((child) => {
    if (!isNode(child)) return child;
    if (child.tag === 'img' && child.attrs.title) return picture(child);
    if (child.tag === 'blockquote') return quote(child);
    return draw(child);
  });
