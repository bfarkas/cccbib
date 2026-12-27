import { useTranslation } from '@/shared/i18n';

export const LiveBadge = () => {
  const t = useTranslation();
  return <span className="liveBadge">{t('Live')}</span>;
};
