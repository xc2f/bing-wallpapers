import NotFoundContent from "@/components/not-found-content";
import { getNotFoundCopyByLocale } from "@/lib/i18n";

export default function NotFound() {
  return <NotFoundContent copyByLocale={getNotFoundCopyByLocale()} />;
}
