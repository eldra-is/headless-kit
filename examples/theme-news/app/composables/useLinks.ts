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
      const label = authorText(link?.label);
      return link?.href && label ? [{ href: link.href, label }] : [];
    });
}
