import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Button,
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
import DumpsterIcon from '@patternfly/react-icons/dist/esm/icons/dumpster-icon';
import PencilAltIcon from '@patternfly/react-icons/dist/esm/icons/pencil-alt-icon';

import { type Secret as PrivateSecret, Secrets as PrivateSecrets } from '@osac/types/private';
import { useDeleteResource, useGetResource } from '@osac/ui-components/api/use-resource';
import { getSecretValues } from '@osac/ui-components/components/Secret/CreatePage/values';
import SecretDataDisplay from '@osac/ui-components/components/Secret/Details/SecretDataDisplay';
import { useTranslation } from '@osac/ui-components/hooks/useTranslation';

import {
  SECRET_OWNER_SEARCH_PARAM,
  getSecretProject,
  getSecretScopeQuery,
} from './SecretAdminScopeSelector';
import { Timestamp } from '../../components/Primitives/Timestamp';
import DeleteResourceModal from '../../components/Resource/DeleteResourceModal';
import { ResourceDetailHeader } from '../../components/Resource/ResourceDetailHeader';
import ResourceDetailsPage from '../../components/Resource/ResourceDetailsPage';
import { SubtleContent } from '../../components/SubtleContent/SubtleContent';

const SECRET_ADMIN_LIST_PATH = '/secrets';

const getListPath = (ownerId: string, project: string) =>
  `${SECRET_ADMIN_LIST_PATH}?${getSecretScopeQuery(ownerId, project)}`;

const secretMatchesOwner = (secret: PrivateSecret, ownerId: string, project: string) =>
  secret.metadata?.tenant === ownerId && secret.metadata.project === project;

interface SecretAdminDetailsContentProps {
  secret: PrivateSecret;
  ownerId: string;
  project: string;
}

const SecretAdminDetailsContent = ({
  secret,
  ownerId,
  project,
}: SecretAdminDetailsContentProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const deleteSecret = useDeleteResource(PrivateSecrets);
  const secretName = secret.metadata?.name || secret.id;
  const dataEntries = getSecretValues(secret).dataEntries;
  const listPath = getListPath(ownerId, project);
  const editPath = `${SECRET_ADMIN_LIST_PATH}/${secret.id}/edit?${getSecretScopeQuery(ownerId, project)}`;

  return (
    <>
      {deleteOpen && (
        <DeleteResourceModal
          resourceName={secretName}
          label={t('This permanently deletes the secret. This action cannot be undone.')}
          errorLabel={t('Failed to delete secret')}
          onClose={() => setDeleteOpen(false)}
          onSuccess={() => navigate(listPath, { replace: true })}
          mutation={deleteSecret}
          variables={{ id: secret.id }}
        />
      )}
      <PageSection hasBodyWrapper={false}>
        <Stack hasGutter>
          <StackItem>
            <Flex justifyContent={{ default: 'justifyContentSpaceBetween' }}>
              <FlexItem>
                <ResourceDetailHeader
                  parentTo={listPath}
                  parentLabel={t('Secrets')}
                  resourceName={secretName}
                />
              </FlexItem>
              <FlexItem>
                <Flex
                  justifyContent={{ default: 'justifyContentFlexEnd' }}
                  spaceItems={{ default: 'spaceItemsSm' }}
                >
                  <FlexItem>
                    <Button
                      variant="secondary"
                      icon={<PencilAltIcon />}
                      onClick={() => navigate(editPath)}
                    >
                      {t('Edit')}
                    </Button>
                  </FlexItem>
                  <FlexItem>
                    <Button
                      variant="danger"
                      icon={<DumpsterIcon />}
                      onClick={() => setDeleteOpen(true)}
                    >
                      {t('Delete')}
                    </Button>
                  </FlexItem>
                </Flex>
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
                  <SubtleContent>{secret.metadata.description}</SubtleContent>
                )}
              </StackItem>
              <StackItem>
                <DescriptionList>
                  <DescriptionListGroup>
                    <DescriptionListTerm>{t('Tenant')}</DescriptionListTerm>
                    <DescriptionListDescription>
                      {secret.metadata?.tenant}
                    </DescriptionListDescription>
                  </DescriptionListGroup>
                  <DescriptionListGroup>
                    <DescriptionListTerm>{t('Project')}</DescriptionListTerm>
                    <DescriptionListDescription>
                      {secret.metadata?.project || t('Default')}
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
              </StackItem>
              <StackItem>
                <SecretDataDisplay entries={dataEntries} />
              </StackItem>
            </Stack>
          </GridItem>
        </Grid>
      </PageSection>
    </>
  );
};

export const SecretAdminDetailsPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const ownerId = searchParams.get(SECRET_OWNER_SEARCH_PARAM) ?? '';
  const project = getSecretProject(ownerId, searchParams);
  const listPath = getListPath(ownerId, project);
  const { data, isLoading, error, refetch } = useGetResource(
    PrivateSecrets,
    { id },
    { enabled: Boolean(id && ownerId) },
  );
  const secret = data?.object;

  if (!ownerId) {
    return (
      <PageSection hasBodyWrapper={false}>
        <Alert variant="warning" isInline title={t('Select a tenant to view this Secret.')}>
          <Button variant="link" onClick={() => navigate(SECRET_ADMIN_LIST_PATH)}>
            {t('Back to Secrets')}
          </Button>
        </Alert>
      </PageSection>
    );
  }

  const found = Boolean(secret && secretMatchesOwner(secret, ownerId, project));

  return (
    <ResourceDetailsPage
      error={error}
      found={found}
      isLoading={isLoading}
      parentLabel={t('Secrets')}
      parentTo={listPath}
      resourceLabel={t('secret')}
      refetch={() => void refetch()}
    >
      {found && secret && (
        <SecretAdminDetailsContent secret={secret} ownerId={ownerId} project={project} />
      )}
    </ResourceDetailsPage>
  );
};

export default SecretAdminDetailsPage;
