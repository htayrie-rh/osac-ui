import { useState } from 'react';
import {
  Button,
  Flex,
  FlexItem,
  FormGroup,
  Stack,
  StackItem,
  TextArea,
  TextInput,
} from '@patternfly/react-core';
import DownloadIcon from '@patternfly/react-icons/dist/esm/icons/download-icon';
import { EyeIcon } from '@patternfly/react-icons/dist/esm/icons/eye-icon';
import { EyeSlashIcon } from '@patternfly/react-icons/dist/esm/icons/eye-slash-icon';
import { LockIcon } from '@patternfly/react-icons/dist/esm/icons/lock-icon';

import { useTranslation } from '../../../hooks/useTranslation';
import type { SecretDataEntry } from '../CreatePage/values';
import { downloadSecretBytes } from '../utils';

interface SecretDataDisplayProps {
  entries: SecretDataEntry[];
}

const SecretDataDisplay = ({ entries }: SecretDataDisplayProps) => {
  const { t } = useTranslation();
  const [showValues, setShowValues] = useState(false);

  return (
    <Stack hasGutter>
      <StackItem>
        <Flex justifyContent={{ default: 'justifyContentFlexEnd' }}>
          <FlexItem>
            <Button
              variant="link"
              icon={showValues ? <EyeSlashIcon /> : <EyeIcon />}
              onClick={() => setShowValues((visible) => !visible)}
            >
              {showValues ? t('Hide values') : t('Reveal values')}
            </Button>
          </FlexItem>
        </Flex>
      </StackItem>
      <StackItem>
        <Stack hasGutter>
          {entries.map((entry) => {
            const fieldId = `secret-value-${entry.key}`;
            const label = t('Secret value for {{key}}', { key: entry.key });

            return (
              <StackItem key={entry.key}>
                <FormGroup label={entry.key} fieldId={fieldId}>
                  {showValues ? (
                    entry.valueType === 'text' ? (
                      <TextArea
                        id={fieldId}
                        aria-label={label}
                        value={entry.value}
                        readOnly
                        rows={4}
                      />
                    ) : (
                      <Button
                        variant="link"
                        icon={<DownloadIcon />}
                        onClick={() => {
                          if (entry.value) {
                            downloadSecretBytes(entry.value, entry.key);
                          }
                        }}
                      >
                        {t('Download value')}
                      </Button>
                    )
                  ) : (
                    <TextInput
                      id={fieldId}
                      aria-label={label}
                      value="********"
                      type="text"
                      readOnlyVariant="default"
                      customIcon={<LockIcon />}
                    />
                  )}
                </FormGroup>
              </StackItem>
            );
          })}
        </Stack>
      </StackItem>
    </Stack>
  );
};

export default SecretDataDisplay;
