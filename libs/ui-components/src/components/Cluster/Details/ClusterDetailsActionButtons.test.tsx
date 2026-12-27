import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { create } from '@bufbuild/protobuf';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  Cluster,
  ClusterCatalogItemReferenceSchema,
  ClusterSchema,
  ClusterState,
  ClusterTemplateReferenceSchema,
  SecretLocalReferenceSchema,
} from '@osac/types';

import { ClusterDetailsPage } from '../ClusterDetailsPage';
import ClusterDetailsActionButtons from './ClusterDetailsActionButtons';
import * as clusterApi from '../../../api/v1/cluster';
import { renderWithProviders } from '../../../test-utils/TestProviders';

vi.mock('../../../api/v1/cluster', async (importOriginal) => {
  const actual = await importOriginal<typeof clusterApi>();
  return {
    ...actual,
    useDownloadKubeconfig: vi.fn(),
    useFetchClusterPassword: vi.fn(),
  };
});

const mockCluster = (state: ClusterState, redactedSecrets = false): Cluster => ({
  $typeName: 'osac.public.v1.Cluster',
  id: 'cluster-123',
  metadata: {
    $typeName: 'osac.public.v1.Metadata',
    displayName: '',
    description: '',
    name: 'my-cluster',
    annotations: {},
    creator: 'foo',
    labels: {},
    project: 'foo',
    tenant: 'foo',
    version: 1,
  },
  status: {
    $typeName: 'osac.public.v1.ClusterStatus',
    state,
    conditions: [],
    apiUrl: '',
    consoleUrl: '',
    nodeSets: {},
    apiEndpoint: '',
    ingressEndpoint: '',
    kubeconfigSecret: redactedSecrets
      ? create(SecretLocalReferenceSchema)
      : {
          $typeName: 'osac.public.v1.SecretLocalReference',
          id: 'kubeconfig-secret-123',
          name: 'my-cluster-kubeconfig',
        },
    passwordSecret: redactedSecrets
      ? create(SecretLocalReferenceSchema)
      : {
          $typeName: 'osac.public.v1.SecretLocalReference',
          id: 'password-secret-123',
          name: 'my-cluster-password',
        },
  },
  spec: {
    $typeName: 'osac.public.v1.ClusterSpec',
    template: create(ClusterTemplateReferenceSchema, { id: '' }),
    templateParameters: {},
    nodeSets: {},
    catalogItem: create(ClusterCatalogItemReferenceSchema, { id: '' }),
  },
});

const ClusterDetailRoutes = () => (
  <Routes>
    <Route path="/clusters/:clusterId" element={<ClusterDetailsPage />} />
  </Routes>
);

describe('ClusterDetailsActionButtons', () => {
  const download = vi.fn();
  const setError = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(clusterApi.useDownloadKubeconfig).mockReturnValue({
      download,
      isPending: false,
      error: undefined,
      setError,
    });
    vi.mocked(clusterApi.useFetchClusterPassword).mockReturnValue({
      isPending: false,
      error: undefined,
      password: undefined,
      retry: vi.fn(),
    });
  });

  const renderButtons = (state: ClusterState = ClusterState.READY) =>
    render(
      <MemoryRouter>
        <ClusterDetailsActionButtons cluster={mockCluster(state)} />
      </MemoryRouter>,
    );

  it('renders download kubeconfig, view password, and delete buttons', () => {
    renderButtons();

    expect(screen.getByRole('button', { name: /Download kubeconfig/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /View password/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Delete/i })).toBeInTheDocument();
  });

  it('disables download kubeconfig when cluster is not ready', () => {
    renderButtons(ClusterState.PROGRESSING);

    expect(screen.getByRole('button', { name: /Download kubeconfig/i })).toBeDisabled();
  });

  it('disables view password when cluster is not ready', () => {
    renderButtons(ClusterState.PROGRESSING);

    expect(screen.getByRole('button', { name: /View password/i })).toBeDisabled();
  });

  it('enables download kubeconfig when cluster is ready', () => {
    renderButtons(ClusterState.READY);

    expect(screen.getByRole('button', { name: /Download kubeconfig/i })).toBeEnabled();
  });

  it('enables view password when cluster is ready', () => {
    renderButtons(ClusterState.READY);

    expect(screen.getByRole('button', { name: /View password/i })).toBeEnabled();
  });

  it('shows Configured for present redacted references and keeps actions disabled', () => {
    render(
      <MemoryRouter>
        <ClusterDetailsActionButtons cluster={mockCluster(ClusterState.READY, true)} />
      </MemoryRouter>,
    );

    expect(screen.getAllByText('Configured')).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Download kubeconfig/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /View password/i })).toBeDisabled();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows redacted Secret status on the cluster detail route without exposing references', async () => {
    const cluster = create(ClusterSchema, mockCluster(ClusterState.READY, true));
    renderWithProviders(<ClusterDetailRoutes />, {
      routerEntries: ['/clusters/cluster-123'],
      apiFixtures: { clusters: [cluster] },
    });

    expect(await screen.findByRole('heading', { name: 'my-cluster' })).toBeInTheDocument();
    expect(screen.getAllByText('Configured')).toHaveLength(2);
    expect(screen.queryByText('kubeconfig-secret-123')).not.toBeInTheDocument();
    expect(screen.queryByText('password-secret-123')).not.toBeInTheDocument();
    expect(screen.queryByText('my-cluster-kubeconfig')).not.toBeInTheDocument();
    expect(screen.queryByText('my-cluster-password')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /secret|kubeconfig|password/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download kubeconfig/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /View password/i })).toBeDisabled();
  });

  it('calls download when download kubeconfig is clicked', async () => {
    const user = userEvent.setup();
    renderButtons();

    await user.click(screen.getByRole('button', { name: /Download kubeconfig/i }));

    expect(download).toHaveBeenCalledWith('kubeconfig-secret-123', 'my-cluster');
  });

  it('shows error modal with retry on failed kubeconfig download', async () => {
    const user = userEvent.setup();
    vi.mocked(clusterApi.useDownloadKubeconfig).mockReturnValue({
      download,
      isPending: false,
      error: new Error('Network error'),
      setError,
    });
    renderButtons();

    expect(screen.getByText(/Failed to download kubeconfig/i)).toBeInTheDocument();
    expect(screen.getByText(/Network error/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Retry/i }));

    expect(download).toHaveBeenCalledWith('kubeconfig-secret-123', 'my-cluster');
  });

  it('opens password modal when view password is clicked', async () => {
    const user = userEvent.setup();
    renderButtons();

    await user.click(screen.getByRole('button', { name: /View password/i }));

    expect(screen.getByText('Cluster password')).toBeInTheDocument();
  });
});
