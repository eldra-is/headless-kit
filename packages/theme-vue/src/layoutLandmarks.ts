import {
  generateLayoutCss,
  layoutNodeClass,
  layoutRenderNodeId,
  type LayoutBreakpoints,
  type LayoutNode,
  type LayoutRenderModel,
  type LayoutRenderNode,
  type ReusableLayoutRenderModel,
  type ReusableLayoutRenderNode,
  type TemplateLayoutRenderModel,
  type TemplateLayoutRenderNode,
} from '@eldrajs/theme-core';

/** Where `EldraLayout` puts the page's `<main>`. See its `landmarks` prop. */
export interface EldraLayoutLandmarks {
  /** The `<main>`'s `id`: what the page's skip link names. */
  main: string;
  /** Blocks that are the page's header when they start it, by `apiId`. */
  header: readonly string[];
  /** Blocks that are the page's footer when they end it, by `apiId`. */
  footer: readonly string[];
}

type Model = LayoutRenderModel | ReusableLayoutRenderModel | TemplateLayoutRenderModel;
type FlexLayout = Extract<LayoutNode, { type: 'flex' }>['layout'];
type Node = LayoutRenderNode | ReusableLayoutRenderNode | TemplateLayoutRenderNode;

export interface LandmarkParts {
  header: Node[];
  main: Node[];
  footer: Node[];
  /** Lays the children of `<main>` out as the page's root lays out its own. */
  mainClass: string;
  css: string;
}

/** Every block in a node is one of these, and it holds at least one. */
function holdsOnly(
  node: Node,
  apiIds: readonly string[],
  apiIdOf: (entryId: string) => string | null
): boolean {
  if (node.type === 'block') return apiIds.includes(apiIdOf(node.entryId) ?? '');
  if (node.type === 'template-block') return apiIds.includes(node.apiId);
  return (
    node.children.length > 0 && node.children.every((child) => holdsOnly(child, apiIds, apiIdOf))
  );
}

/**
 * The page's top-level nodes as header, main and footer, or `null` when the page has neither a header
 * nor a footer of its own, or its root arranges its children in a way one more box would change (a
 * row, a grid, room shared out between them): all of it is then the page's main part.
 *
 * Only the first nodes can be the header and only the last one the footer, and only when nothing else
 * is in them: a component that holds the navigation and a hero stays whole, in `<main>`.
 */
export function landmarkParts(
  root: Model['root'],
  landmarks: EldraLayoutLandmarks,
  apiIdOf: (entryId: string) => string | null,
  breakpoints: LayoutBreakpoints
): LandmarkParts | null {
  if (root.type !== 'flex') return null;
  const { direction, wrap, justify, gap, align } = root.layout as FlexLayout;
  if (Object.values(direction).some((value) => value !== 'column')) return null;
  if (Object.values(wrap ?? {}).some((value) => value !== 'nowrap')) return null;
  if (Object.values(justify ?? {}).some((value) => value !== 'start')) return null;

  const nodes: Node[] = [...root.children];
  let start = 0;
  while (start < nodes.length && holdsOnly(nodes[start]!, landmarks.header, apiIdOf)) start += 1;
  const last = nodes.at(-1);
  const end =
    nodes.length > start && last !== undefined && holdsOnly(last, landmarks.footer, apiIdOf)
      ? nodes.length - 1
      : nodes.length;
  if (start === 0 && end === nodes.length) return null;

  // An id of its own, so that it never shares a class with a node of the author's.
  const id = layoutRenderNodeId(`main\u0000${root.id}`);
  const mainClass = layoutNodeClass(id);
  const css = generateLayoutCss(
    {
      version: 1,
      root: {
        id,
        type: 'flex',
        layout: { direction, ...(gap ? { gap } : {}), ...(align ? { align } : {}) },
        children: [],
      },
    },
    undefined,
    undefined,
    breakpoints
  );
  return {
    header: nodes.slice(0, start),
    main: nodes.slice(start, end),
    footer: nodes.slice(end),
    mainClass,
    // The root stays what the blocks' container queries measure, and `<main>` takes its whole width.
    css: `${css}.${mainClass}{container-type:normal;align-self:stretch;}`,
  };
}
