import { useSearchParams } from 'react-router-dom';
import {
  SearchInput,
  Toolbar,
  ToolbarContent,
  ToolbarGroup,
  ToolbarItem,
} from '@patternfly/react-core';
import { Table, Tbody, Td, Th, Thead, Tr } from '@patternfly/react-table';

import { type Secret as PrivateSecret, Secrets as PrivateSecrets } from '@osac/types/private';
import { cel } from '@osac/ui-components/api/cel';
import { useListResource } from '@osac/ui-components/api/use-resource';
import ListPage from '@osac/ui-components/components/Page/ListPage';
import ListPageBody from '@osac/ui-components/components/Page/ListPageBody';
import CreateButton from '@osac/ui-components/components/Primitives/CreateButton.tsx';
import { Timestamp } from '@osac/ui-components/components/Primitives/Timestamp';
import ResourceNameField from '@osac/ui-components/components/Resource/ResourceNameField';
import { SubtleContent } from '@osac/ui-components/components/SubtleContent/SubtleContent';
import { SEARCH_PARAM, usePageFilter } from '@osac/ui-components/hooks/use-page-filter';
import { useTranslation } from '@osac/ui-components/hooks/useTranslation';

import SecretAdminScopeSelector, {
  SECRET_OWNER_SEARCH_PARAM,
  getSecretProject,
  getSecretScopeQuery,
} from './SecretAdminScopeSelector';

export const SecretAdminListPage = () => {
  const { t } = useTranslation();
  const [search, setSearch] = usePageFilter(SEARCH_PARAM);
  const [searchParams] = useSearchParams();
  const ownerId = searchParams.get(SECRET_OWNER_SEARCH_PARAM) ?? '';
  const project = getSecretProject(ownerId, searchParams);
  const filter = cel<PrivateSecret>((builder) =>
    builder.and(
      ownerId ? builder.field('metadata.tenant').equals(ownerId) : undefined,
      builder.field('metadata.project').equals(project),
      search ? builder.field('metadata.name').contains(search) : undefined,
    ),
  );
  const { data, isLoading, isPlaceholderData, error } = useListResource(
    PrivateSecrets,
    { filter },
    { enabled: Boolean(ownerId) },
  );
  const secrets = ownerId && !isPlaceholderData ? (data?.items ?? []) : [];
  const createUrl = `/secrets/create?${getSecretScopeQuery(ownerId, project)}`;

  return (
    <ListPage
      title={t('Secrets')}
      actions={
        ownerId ? <CreateButton to={createUrl}>{t('Create secret')}</CreateButton> : undefined
      }
      error={error}
    >
      <Toolbar>
        <ToolbarContent>
          <ToolbarGroup>
            <ToolbarItem>
              <SearchInput
                placeholder={t('Search secrets')}
                value={search}
                onChange={(_event, value) => setSearch(value)}
                onClear={() => setSearch('')}
                aria-label={t('Search secrets')}
              />
            </ToolbarItem>
          </ToolbarGroup>
        </ToolbarContent>
      </Toolbar>
      <Toolbar>
        <ToolbarContent>
          <ToolbarGroup>
            <ToolbarItem>
              <SecretAdminScopeSelector />
            </ToolbarItem>
          </ToolbarGroup>
        </ToolbarContent>
      </Toolbar>
      <ListPageBody isLoading={Boolean(ownerId) && (isLoading || isPlaceholderData)} error={error}>
        {!ownerId ? (
          <SubtleContent component="p">{t('Select a tenant')}</SubtleContent>
        ) : secrets.length === 0 ? (
          <SubtleContent component="p">
            {search
              ? t('No secrets match your search.')
              : t('No secrets yet. Create one to get started.')}
          </SubtleContent>
        ) : (
          <Table aria-label={t('Secrets')} variant="compact">
            <Thead>
              <Tr>
                <Th>{t('Name')}</Th>
                <Th>{t('Tenant')}</Th>
                <Th>{t('Project')}</Th>
                <Th>{t('Description')}</Th>
                <Th>{t('Created')}</Th>
              </Tr>
            </Thead>
            <Tbody>
              {secrets.map((secret) => (
                <Tr key={secret.id}>
                  <Td dataLabel={t('Name')}>
                    <ResourceNameField
                      resource={secret}
                      detailsUrl={`/secrets/${secret.id}?${getSecretScopeQuery(ownerId, project)}`}
                    />
                  </Td>
                  <Td dataLabel={t('Tenant')}>{secret.metadata?.tenant ?? ownerId}</Td>
                  <Td dataLabel={t('Project')}>{secret.metadata?.project || t('Default')}</Td>
                  <Td dataLabel={t('Description')}>{secret.metadata?.description || '—'}</Td>
                  <Td dataLabel={t('Created')}>
                    <Timestamp value={secret.metadata?.creationTimestamp} />
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        )}
      </ListPageBody>
    </ListPage>
  );
};

export default SecretAdminListPage;
