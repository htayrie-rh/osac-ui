import { useParams } from 'react-router-dom';
import {
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Divider,
  Flex,
  FlexItem,
  Grid,
  GridItem,
  PageSection,
  Stack,
  StackItem,
  Title,
} from '@patternfly/react-core';

import { Secret, Secrets } from '@osac/types';
import { useGetResource } from '@osac/ui-components/api/use-resource';
import { useTranslation } from '@osac/ui-components/hooks/useTranslation';

import SecretDataDisplay from './SecretDataDisplay';
import SecretDetailsActionButtons from './SecretDetailsActionButtons';
import { Timestamp } from '../../Primitives/Timestamp';
import { ResourceDetailHeader } from '../../Resource/ResourceDetailHeader';
import ResourceDetailsPage from '../../Resource/ResourceDetailsPage';
import { SubtleContent } from '../../SubtleContent/SubtleContent';
import { getSecretValues } from '../CreatePage/values';
import { getSecretType } from '../utils';

interface SecretDetailsPageContentProps {
  secret: Secret;
}

const SecretDetailsPageContent = ({ secret }: SecretDetailsPageContentProps) => {
  const { t } = useTranslation();
  const secretName = secret.metadata?.name || secret.id;
  const dataEntries = getSecretValues(secret).dataEntries;

  return (
    <>
      <PageSection hasBodyWrapper={false}>
        <Stack hasGutter>
          <StackItem>
            <Flex
              justifyContent={{ default: 'justifyContentSpaceBetween' }}
              alignItems={{ default: 'alignItemsFlexStart' }}
              flexWrap={{ default: 'wrap' }}
              spaceItems={{ default: 'spaceItemsMd' }}
            >
              <FlexItem>
                <ResourceDetailHeader
                  parentTo="/secrets"
                  parentLabel={t('Secrets')}
                  resourceName={secretName}
                />
              </FlexItem>
              <FlexItem>
                <SecretDetailsActionButtons secret={secret} />
              </FlexItem>
            </Flex>
          </StackItem>
          <StackItem>
            <Divider />
          </StackItem>
        </Stack>
      </PageSection>

      <PageSection hasBodyWrapper={false}>
        <Grid hasGutter>
          <GridItem md={6}>
            <Stack hasGutter>
              <StackItem>
                <Title headingLevel="h5">{t('Overview')}</Title>
                {secret.metadata?.description && (
                  <SubtleContent>{secret.metadata?.description}</SubtleContent>
                )}
              </StackItem>
              <StackItem>
                <DescriptionList>
                  <DescriptionListGroup>
                    <DescriptionListTerm>{t('Project')}</DescriptionListTerm>
                    <DescriptionListDescription>
                      {secret.metadata?.project || t('Default')}
                    </DescriptionListDescription>
                  </DescriptionListGroup>
                  <DescriptionListGroup>
                    <DescriptionListTerm>{t('Type')}</DescriptionListTerm>
                    <DescriptionListDescription>
                      {getSecretType(secret, t)}
                    </DescriptionListDescription>
                  </DescriptionListGroup>
                  <DescriptionListGroup>
                    <DescriptionListTerm>{t('Created')}</DescriptionListTerm>
                    <DescriptionListDescription>
                      <Timestamp value={secret.metadata?.creationTimestamp} />
                    </DescriptionListDescription>
                  </DescriptionListGroup>
                </DescriptionList>
              </StackItem>
            </Stack>
          </GridItem>
          <GridItem md={6}>
            <Stack hasGutter>
              <StackItem>
                <Title headingLevel="h5">{t('Secret data')}</Title>
                <SecretDataDisplay entries={dataEntries} />
              </StackItem>
            </Stack>
          </GridItem>
        </Grid>
      </PageSection>
    </>
  );
};

const SecretDetailsPage = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, error, refetch } = useGetResource(
    Secrets,
    { id: id ?? '' },
    { enabled: Boolean(id) },
  );

  return (
    <ResourceDetailsPage
      error={error}
      found={!!data?.object}
      isLoading={isLoading}
      parentLabel={t('Secrets')}
      parentTo="/secrets"
      refetch={refetch}
    >
      {data?.object && <SecretDetailsPageContent secret={data.object} />}
    </ResourceDetailsPage>
  );
};

export default SecretDetailsPage;
