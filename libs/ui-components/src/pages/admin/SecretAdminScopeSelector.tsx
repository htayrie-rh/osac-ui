import type { MouseEvent } from 'react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Alert,
  Flex,
  FlexItem,
  FormGroup,
  MenuToggle,
  Select,
  SelectList,
  SelectOption,
} from '@patternfly/react-core';

import { type Project } from '@osac/types';
import { Tenants } from '@osac/types/private';
import { cel } from '@osac/ui-components/api/cel';
import { useListResource } from '@osac/ui-components/api/use-resource';
import { useAllProjects } from '@osac/ui-components/api/v1/project';
import { getFullProjectPath } from '@osac/ui-components/components/Project/utils';
import { useTranslation } from '@osac/ui-components/hooks/useTranslation';
import { getErrorMessage } from '@osac/ui-components/utils/error';

export const SECRET_OWNER_SEARCH_PARAM = 'owner';
export const SECRET_SCOPE_PROJECT_SEARCH_PARAM = 'scopeProject';
export const SECRET_SYSTEM_PROJECT = 'system';

const PLATFORM_TENANT_IDS = new Set(['shared', 'system']);

export const getDefaultSecretProject = (tenantId: string) =>
  PLATFORM_TENANT_IDS.has(tenantId) ? '' : SECRET_SYSTEM_PROJECT;

export const getSecretProject = (tenantId: string, searchParams: URLSearchParams) =>
  searchParams.has(SECRET_SCOPE_PROJECT_SEARCH_PARAM)
    ? (searchParams.get(SECRET_SCOPE_PROJECT_SEARCH_PARAM) ?? '')
    : getDefaultSecretProject(tenantId);

export const getSecretScopeQuery = (tenantId: string, project: string) => {
  const params = new URLSearchParams({ [SECRET_OWNER_SEARCH_PARAM]: tenantId });
  if (project !== getDefaultSecretProject(tenantId)) {
    params.set(SECRET_SCOPE_PROJECT_SEARCH_PARAM, project);
  }
  return params.toString();
};

const SecretAdminScopeSelector = () => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [isProjectOpen, setIsProjectOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const ownerId = searchParams.get(SECRET_OWNER_SEARCH_PARAM) ?? '';
  const project = getSecretProject(ownerId, searchParams);
  const { data, isLoading, error } = useListResource(Tenants);
  const tenants = data?.items ?? [];
  const selectedTenant = tenants.find((tenant) => tenant.id === ownerId);
  const projectFilter = cel<Project>((filter) => filter.field('metadata.tenant').equals(ownerId));
  const {
    data: projects = [],
    isLoading: isProjectsLoading,
    error: projectsError,
  } = useAllProjects({ filter: projectFilter }, { enabled: Boolean(ownerId) });
  const projectPaths = projects
    .filter((project) => project.metadata?.tenant === ownerId)
    .map(getFullProjectPath)
    .filter((path) => path !== '')
    .sort((a, b) => a.localeCompare(b));

  const selectOwner = (_event: MouseEvent<Element> | undefined, value: string | number) => {
    const selectedOwner = String(value);
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (selectedOwner) {
          next.set(SECRET_OWNER_SEARCH_PARAM, selectedOwner);
          next.delete(SECRET_SCOPE_PROJECT_SEARCH_PARAM);
        } else {
          next.delete(SECRET_OWNER_SEARCH_PARAM);
          next.delete(SECRET_SCOPE_PROJECT_SEARCH_PARAM);
        }
        return next;
      },
      { replace: true },
    );
    setIsOpen(false);
  };

  const selectProject = (_event: MouseEvent<Element> | undefined, value: string | number) => {
    const selectedProject = String(value);
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (selectedProject === getDefaultSecretProject(ownerId)) {
          next.delete(SECRET_SCOPE_PROJECT_SEARCH_PARAM);
        } else {
          next.set(SECRET_SCOPE_PROJECT_SEARCH_PARAM, selectedProject);
        }
        return next;
      },
      { replace: true },
    );
    setIsProjectOpen(false);
  };

  return (
    <Flex gap={{ default: 'gapMd' }} alignItems={{ default: 'alignItemsFlexEnd' }}>
      <FlexItem>
        <FormGroup label={t('Tenant')} fieldId="secret-owner">
          <Select
            id="secret-owner-select"
            isOpen={isOpen}
            selected={ownerId}
            onSelect={selectOwner}
            onOpenChange={setIsOpen}
            toggle={(toggleRef) => (
              <MenuToggle
                ref={toggleRef}
                id="secret-owner"
                onClick={() => setIsOpen((open) => !open)}
                isExpanded={isOpen}
                isDisabled={isLoading || Boolean(error)}
                isFullWidth
                aria-busy={isLoading || undefined}
              >
                {selectedTenant?.metadata?.name ?? t('Select a tenant')}
              </MenuToggle>
            )}
            shouldFocusToggleOnSelect
          >
            <SelectList>
              <SelectOption value="" isSelected={!ownerId}>
                {t('Select a tenant')}
              </SelectOption>
              {tenants.map((tenant) => (
                <SelectOption key={tenant.id} value={tenant.id} isSelected={tenant.id === ownerId}>
                  {tenant.metadata?.name || tenant.id}
                </SelectOption>
              ))}
            </SelectList>
          </Select>
        </FormGroup>
      </FlexItem>
      <FlexItem>
        <FormGroup label={t('Project')} fieldId="secret-project">
          <Select
            id="secret-project-select"
            isOpen={isProjectOpen}
            selected={project}
            onSelect={selectProject}
            onOpenChange={setIsProjectOpen}
            toggle={(toggleRef) => (
              <MenuToggle
                ref={toggleRef}
                id="secret-project"
                onClick={() => setIsProjectOpen((open) => !open)}
                isExpanded={isProjectOpen}
                isDisabled={!ownerId || isProjectsLoading || Boolean(projectsError)}
                isFullWidth
                aria-busy={isProjectsLoading || undefined}
              >
                {ownerId ? project || t('Default') : t('Select a tenant')}
              </MenuToggle>
            )}
            shouldFocusToggleOnSelect
          >
            <SelectList>
              <SelectOption value="" isSelected={project === ''}>
                {t('Default')}
              </SelectOption>
              {projectPaths.map((path) => (
                <SelectOption key={path} value={path} isSelected={path === project}>
                  {path}
                </SelectOption>
              ))}
            </SelectList>
          </Select>
        </FormGroup>
      </FlexItem>
      {error ? (
        <FlexItem>
          <Alert variant="danger" isInline title={t('Failed to fetch tenants')}>
            {getErrorMessage(error)}
          </Alert>
        </FlexItem>
      ) : null}
      {projectsError ? (
        <FlexItem>
          <Alert variant="danger" isInline title={t('Failed to fetch projects')}>
            {getErrorMessage(projectsError)}
          </Alert>
        </FlexItem>
      ) : null}
    </Flex>
  );
};

export default SecretAdminScopeSelector;
