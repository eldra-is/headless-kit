import { useEldraLink } from '@eldrajs/theme-vue';
import { authorText } from '../utils/authorText';

export interface SiteLink {
  href: string;
  label: string;
}

/** The links of a list field that lead somewhere and say where. */
export function useLinks(): (values: readonly EldraLink[] | undefined) => SiteLink[] {
  const resolve = useEldraLink();
  return (values) =>
    (values ?? []).flatMap((value) => {
      const link = resolve(value);
      return link?.href && authorText(link.label) ? [{ href: link.href, label: link.label }] : [];
    });
}
