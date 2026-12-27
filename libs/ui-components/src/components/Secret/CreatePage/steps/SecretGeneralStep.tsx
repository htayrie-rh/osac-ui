import { FormGroup, Stack, StackItem, TextInput, Title } from '@patternfly/react-core';

import NameField from '@osac/ui-components/components/catalogProvision/wizard/fields/NameField';
import { InputField } from '@osac/ui-components/components/Form/InputField';
import OsacForm from '@osac/ui-components/components/Form/OsacForm';
import ProjectField from '@osac/ui-components/components/Form/ProjectField';

import { useTranslation } from '../../../../hooks/useTranslation';
import SecretDataField from '../fields/SecretDataField';

interface SecretGeneralStepProps {
  isEdit: boolean;
  fixedTenant?: string;
  fixedProject?: string;
}

const SecretGeneralStep = ({ isEdit, fixedTenant, fixedProject }: SecretGeneralStepProps) => {
  const { t } = useTranslation();

  return (
    <Stack hasGutter>
      <StackItem>
        <Title headingLevel="h2" size="lg">
          {t('General')}
        </Title>
      </StackItem>
      <StackItem>
        <OsacForm>
          {fixedTenant && (
            <FormGroup label={t('Tenant')} fieldId="secret-owner">
              <TextInput id="secret-owner" value={fixedTenant} isDisabled />
            </FormGroup>
          )}
          {fixedProject ? (
            <FormGroup label={t('Project')} fieldId="secret-project">
              <TextInput id="secret-project" value={fixedProject} isDisabled />
            </FormGroup>
          ) : (
            <ProjectField isDisabled={isEdit} />
          )}
          <NameField isDisabled={isEdit} />
          <InputField
            name="metadata.description"
            label={t('Description')}
            fieldId="description-field"
            multiline
          />
          <SecretDataField />
        </OsacForm>
      </StackItem>
    </Stack>
  );
};

export default SecretGeneralStep;
