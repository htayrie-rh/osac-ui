import { useCallback, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { create } from '@bufbuild/protobuf';
import { Code, ConnectError } from '@connectrpc/connect';
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Bullseye,
  Button,
  PageSection,
  PageSectionTypes,
  Spinner,
  Stack,
  StackItem,
  Title,
  Wizard,
  WizardStep,
} from '@patternfly/react-core';
import { Formik } from 'formik';
import type { FormikHelpers } from 'formik';

import {
  type Secret as PrivateSecret,
  SecretSchema as PrivateSecretSchema,
  Secrets as PrivateSecrets,
} from '@osac/types/private';
import { useCreateResource, useGetResource } from '@osac/ui-components/api/use-resource';
import { useUpdatePrivateSecret } from '@osac/ui-components/api/v1/private/secrets';
import { useTranslation } from '@osac/ui-components/hooks/useTranslation';
import { getErrorMessage } from '@osac/ui-components/utils/error';

import { SECRET_OWNER_SEARCH_PARAM, SECRET_SYSTEM_PROJECT } from './SecretAdminScopeSelector';
import { FieldValidationProvider } from '../../components/Form/FieldValidationContext';
import LeaveFormConfirmation from '../../components/Form/LeaveFormConfirmation';
import { ResourceDetailsPageError } from '../../components/Resource/ResourceDetailsPageError';
import {
  buildSecretCreatePayload,
  buildSecretUpdatePayload,
} from '../../components/Secret/CreatePage/payload';
import SecretGeneralStep from '../../components/Secret/CreatePage/steps/SecretGeneralStep';
import SecretReviewStep from '../../components/Secret/CreatePage/steps/SecretReviewStep';
import {
  getSecretValidationSchema,
  secretStepHasErrors,
} from '../../components/Secret/CreatePage/validation';
import { type SecretValues, getSecretValues } from '../../components/Secret/CreatePage/values';
import { OSACWizardFooter } from '../../components/Wizard/OSACWizardFooter';

type SecretAdminWizardSteps = 'general' | 'review';

const SECRET_ADMIN_LIST_PATH = '/admin/secrets';

const getListPath = (ownerId: string) =>
  `${SECRET_ADMIN_LIST_PATH}?${SECRET_OWNER_SEARCH_PARAM}=${encodeURIComponent(ownerId)}`;

const getDetailPath = (id: string, ownerId: string) =>
  `${SECRET_ADMIN_LIST_PATH}/${id}?${SECRET_OWNER_SEARCH_PARAM}=${encodeURIComponent(ownerId)}`;

const secretMatchesOwner = (secret: PrivateSecret, ownerId: string) =>
  secret.metadata?.tenant === ownerId && secret.metadata.project === SECRET_SYSTEM_PROJECT;

interface SecretAdminFormProps {
  ownerId: string;
  secret?: PrivateSecret;
  refreshSecret: () => Promise<PrivateSecret>;
}

const SecretAdminForm = ({ ownerId, secret, refreshSecret }: SecretAdminFormProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isEdit = Boolean(secret);
  const {
    mutateAsync: createAsync,
    error: createError,
    reset: resetCreate,
  } = useCreateResource(PrivateSecrets);
  const {
    mutateAsync: updateAsync,
    error: updateError,
    reset: resetUpdate,
  } = useUpdatePrivateSecret();
  const [currentStep, setCurrentStep] = useState<SecretAdminWizardSteps>('general');
  const [version, setVersion] = useState(secret?.metadata?.version ?? 0);
  const [requiresRefresh, setRequiresRefresh] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<unknown>();

  const handleErrorReset = useCallback(() => {
    resetCreate();
    resetUpdate();
  }, [resetCreate, resetUpdate]);

  const initialValues = getSecretValues(secret);
  if (!secret) {
    initialValues.metadata.project = SECRET_SYSTEM_PROJECT;
  }

  const resetBeforeNavigate = async (
    values: SecretValues,
    path: string,
    resetForm: FormikHelpers<SecretValues>['resetForm'],
  ) => {
    resetForm({ values });
    // Let Formik commit the pristine values before the unsaved-change blocker checks navigation.
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    navigate(path);
  };

  const refreshLatestVersion = async () => {
    setIsRefreshing(true);
    setRefreshError(undefined);
    try {
      const refreshedSecret = await refreshSecret();
      setVersion(refreshedSecret.metadata?.version ?? 0);
      setRequiresRefresh(false);
      resetUpdate();
    } catch (error) {
      setRefreshError(error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const onSubmit = async (values: SecretValues, { resetForm }: FormikHelpers<SecretValues>) => {
    try {
      if (secret) {
        await updateAsync({
          id: secret.id,
          version,
          changes: buildSecretUpdatePayload(values, secret),
        });
        await resetBeforeNavigate(values, getDetailPath(secret.id, ownerId), resetForm);
      } else {
        const payload = buildSecretCreatePayload(values);
        const response = await createAsync({
          object: create(PrivateSecretSchema, {
            metadata: {
              name: values.metadata.name,
              description: values.metadata.description,
              tenant: ownerId,
              project: SECRET_SYSTEM_PROJECT,
            },
            data: payload.data,
          }),
        });
        await resetBeforeNavigate(
          values,
          response.object?.id ? getDetailPath(response.object.id, ownerId) : getListPath(ownerId),
          resetForm,
        );
      }
    } catch (error) {
      if (error instanceof ConnectError && error.code === Code.FailedPrecondition && secret) {
        setRequiresRefresh(true);
      }
    }
  };

  const listPath = getListPath(ownerId);
  const detailPath = secret ? getDetailPath(secret.id, ownerId) : listPath;

  return (
    <Formik<SecretValues>
      initialValues={initialValues}
      validationSchema={getSecretValidationSchema(t, isEdit)}
      onSubmit={onSubmit}
    >
      <>
        <PageSection hasBodyWrapper={false}>
          <Breadcrumb>
            <BreadcrumbItem>
              <Button variant="link" isInline onClick={() => navigate(listPath)}>
                {t('Secrets')}
              </Button>
            </BreadcrumbItem>
            {secret && (
              <BreadcrumbItem>
                <Button variant="link" isInline onClick={() => navigate(detailPath)}>
                  {secret.metadata?.name}
                </Button>
              </BreadcrumbItem>
            )}
            <BreadcrumbItem isActive>
              {isEdit ? t('Edit secret') : t('Create secret')}
            </BreadcrumbItem>
          </Breadcrumb>
          <Title headingLevel="h1" size="3xl">
            {isEdit ? t('Edit secret') : t('Create secret')}
          </Title>
        </PageSection>
        <FieldValidationProvider>
          <LeaveFormConfirmation />
          {requiresRefresh && (
            <PageSection hasBodyWrapper={false}>
              <Alert
                variant="warning"
                isInline
                title={t('This Secret changed since you opened it.')}
              >
                <Stack hasGutter>
                  <StackItem>
                    {t(
                      'Your unsaved changes are preserved. Refresh the latest version before saving again.',
                    )}
                  </StackItem>
                  <StackItem>
                    <Button
                      variant="secondary"
                      onClick={() => void refreshLatestVersion()}
                      isDisabled={isRefreshing}
                      isLoading={isRefreshing}
                    >
                      {t('Refresh latest version')}
                    </Button>
                  </StackItem>
                  {!!refreshError && (
                    <StackItem>
                      <Alert variant="danger" isInline title={t('Failed to refresh Secret')}>
                        {getErrorMessage(refreshError)}
                      </Alert>
                    </StackItem>
                  )}
                </Stack>
              </Alert>
            </PageSection>
          )}
          <PageSection
            hasBodyWrapper={false}
            type={PageSectionTypes.wizard}
            aria-label={t('Secret create wizard')}
          >
            <Wizard
              navAriaLabel={t('Create Secret steps')}
              isVisitRequired
              footer={
                <OSACWizardFooter
                  onCancel={() => navigate(detailPath)}
                  stepHasErrors={secretStepHasErrors}
                  isEdit={isEdit}
                  error={createError || (requiresRefresh ? undefined : updateError)}
                  onErrorReset={handleErrorReset}
                  isNextDisabled={requiresRefresh || isRefreshing}
                />
              }
              onStepChange={(_, step) => setCurrentStep(step.id as SecretAdminWizardSteps)}
            >
              <WizardStep id="general" name={t('General')}>
                {currentStep === 'general' && (
                  <SecretGeneralStep
                    isEdit={isEdit}
                    fixedTenant={ownerId}
                    fixedProject={SECRET_SYSTEM_PROJECT}
                  />
                )}
              </WizardStep>
              <WizardStep id="review" name={t('Review')}>
                {currentStep === 'review' && <SecretReviewStep />}
              </WizardStep>
            </Wizard>
          </PageSection>
        </FieldValidationProvider>
      </>
    </Formik>
  );
};

export const SecretAdminCreateWizard = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const ownerId = searchParams.get(SECRET_OWNER_SEARCH_PARAM) ?? '';
  const { data, isLoading, error, refetch } = useGetResource(
    PrivateSecrets,
    { id: id ?? '' },
    { enabled: Boolean(id && ownerId) },
  );
  const secret = data?.object;
  const listPath = getListPath(ownerId);

  if (!ownerId) {
    return (
      <PageSection hasBodyWrapper={false}>
        <Alert
          variant="warning"
          isInline
          title={
            id
              ? t('Select a tenant before editing this Secret.')
              : t('Select a tenant before creating a Secret.')
          }
        >
          <Button variant="link" onClick={() => navigate(SECRET_ADMIN_LIST_PATH)}>
            {t('Back to Secrets')}
          </Button>
        </Alert>
      </PageSection>
    );
  }

  if (id && isLoading && !secret) {
    return (
      <Bullseye>
        <Spinner />
      </Bullseye>
    );
  }

  if (id && !secret && error) {
    return (
      <PageSection hasBodyWrapper={false}>
        <Alert variant="danger" isInline title={t('Failed to fetch Secret')}>
          {getErrorMessage(error)}
        </Alert>
      </PageSection>
    );
  }

  if (id && (!secret || !secretMatchesOwner(secret, ownerId))) {
    return (
      <ResourceDetailsPageError
        parentTo={listPath}
        parentLabel={t('Secrets')}
        resourceLabel={t('secret')}
        variant="not-found"
      />
    );
  }

  const refreshSecret = async () => {
    const result = await refetch();
    if (result.error) {
      throw new Error(getErrorMessage(result.error));
    }

    const refreshedSecret = result.data?.object;
    if (!refreshedSecret || !secretMatchesOwner(refreshedSecret, ownerId)) {
      throw new Error(t('The Secret is no longer available in this tenant scope.'));
    }
    return refreshedSecret;
  };

  return <SecretAdminForm ownerId={ownerId} secret={secret} refreshSecret={refreshSecret} />;
};

export default SecretAdminCreateWizard;
