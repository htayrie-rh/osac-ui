import type { SecretLocalReference } from '@osac/types';
import { SubtleContent } from '@osac/ui-components/components/SubtleContent/SubtleContent';
import { useTranslation } from '@osac/ui-components/hooks/useTranslation';

export interface SecretReferenceStatusProps {
  reference?: SecretLocalReference;
}

const SecretReferenceStatus = ({ reference }: SecretReferenceStatusProps) => {
  const { t } = useTranslation();

  if (!reference || reference.id || reference.name) {
    return null;
  }

  return <SubtleContent component="p">{t('Configured')}</SubtleContent>;
};

export default SecretReferenceStatus;
