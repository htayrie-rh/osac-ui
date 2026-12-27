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
  TextInput,
} from '@patternfly/react-core';

import { Tenants } from '@osac/types/private';
import { useListResource } from '@osac/ui-components/api/use-resource';
import { useTranslation } from '@osac/ui-components/hooks/useTranslation';
import { getErrorMessage } from '@osac/ui-components/utils/error';

export const SECRET_OWNER_SEARCH_PARAM = 'owner';
export const SECRET_SYSTEM_PROJECT = 'system';

const SecretAdminScopeSelector = () => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const ownerId = searchParams.get(SECRET_OWNER_SEARCH_PARAM) ?? '';
  const { data, isLoading, error } = useListResource(Tenants);
  const tenants = data?.items ?? [];
  const selectedTenant = tenants.find((tenant) => tenant.id === ownerId);

  const selectOwner = (_event: MouseEvent<Element> | undefined, value: string | number) => {
    const selectedOwner = String(value);
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (selectedOwner) {
          next.set(SECRET_OWNER_SEARCH_PARAM, selectedOwner);
        } else {
          next.delete(SECRET_OWNER_SEARCH_PARAM);
        }
        return next;
      },
      { replace: true },
    );
    setIsOpen(false);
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
          <TextInput id="secret-project" value={SECRET_SYSTEM_PROJECT} isDisabled />
        </FormGroup>
      </FlexItem>
      {error ? (
        <FlexItem>
          <Alert variant="danger" isInline title={t('Failed to fetch tenants')}>
            {getErrorMessage(error)}
          </Alert>
        </FlexItem>
      ) : null}
    </Flex>
  );
};

export default SecretAdminScopeSelector;
