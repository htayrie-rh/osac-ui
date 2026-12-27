import React, { type ReactNode, createElement } from 'react';
import { create } from '@bufbuild/protobuf';
import { Code, ConnectError } from '@connectrpc/connect';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  type Secret as PrivateSecret,
  SecretSchema as PrivateSecretSchema,
  Secrets as PrivateSecrets,
  SecretsUpdateResponseSchema as PrivateSecretsUpdateResponseSchema,
} from '@osac/types/private';

import { type UpdatePrivateSecretInput, useUpdatePrivateSecret } from './secrets';
import { createMockConnectTransport } from '../../../test-utils/createMockConnectTransport';
import { ApiProvider, useApiFetch } from '../../api-context';

const makeSecret = (id: string, version: number): PrivateSecret =>
  create(PrivateSecretSchema, {
    id,
    metadata: {
      name: `secret-${id}`,
      project: 'system',
      description: 'original description',
      version,
    },
    data: { token: new TextEncoder().encode('original value') },
  });

const makeWrapper = (transport: ReturnType<typeof createMockConnectTransport>) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      ApiProvider,
      { transport } as React.ComponentProps<typeof ApiProvider>,
      createElement(QueryClientProvider, { client: queryClient }, children),
    );
  return { wrapper, queryClient };
};

describe('useUpdatePrivateSecret', () => {
  const input: UpdatePrivateSecretInput = {
    id: 'secret-1',
    version: 7,
    changes: {
      metadata: { description: 'updated description' },
      data: { token: new TextEncoder().encode('updated value') },
    },
  };

  it('sends the fetched version, only changed fields, and lock=true', async () => {
    let captured:
      | {
          object?: PrivateSecret;
          updateMask?: { paths?: string[] };
          lock?: boolean;
        }
      | undefined;
    const transport = createMockConnectTransport(
      { privateSecrets: [makeSecret('secret-1', 7)] },
      {
        onPrivateSecretUpdate: (req) => {
          captured = req;
          return create(PrivateSecretsUpdateResponseSchema, {
            object: makeSecret('secret-1', 8),
          });
        },
      },
    );
    const { wrapper, queryClient } = makeWrapper(transport);
    const listKey = [PrivateSecrets.typeName, 'list', {}];
    queryClient.setQueryData(listKey, { items: [] });
    const { result } = renderHook(() => useUpdatePrivateSecret(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(input);
    });

    expect(captured?.object?.id).toBe('secret-1');
    expect(captured?.object?.metadata).toMatchObject({
      version: 7,
      description: 'updated description',
    });
    expect(new TextDecoder().decode(captured?.object?.data.token)).toBe('updated value');
    expect(captured?.updateMask?.paths).toEqual(['metadata.description', 'data']);
    expect(captured?.updateMask?.paths).not.toContain('metadata.version');
    expect(captured?.lock).toBe(true);
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
  });

  it('propagates stale-version conflicts without retrying', async () => {
    let updateCalls = 0;
    const transport = createMockConnectTransport(
      { privateSecrets: [makeSecret('secret-1', 7)] },
      {
        onPrivateSecretUpdate: () => {
          updateCalls += 1;
          throw new ConnectError('Secret has changed since it was read', Code.FailedPrecondition);
        },
      },
    );
    const { wrapper } = makeWrapper(transport);
    const { result } = renderHook(() => useUpdatePrivateSecret(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(input)).rejects.toThrow(
        'Secret has changed since it was read',
      );
    });

    expect(result.current.isError).toBe(true);
    expect(updateCalls).toBe(1);
  });

  it('returns an error when the update response has no Secret', async () => {
    const transport = createMockConnectTransport(
      { privateSecrets: [makeSecret('secret-1', 7)] },
      { onPrivateSecretUpdate: () => create(PrivateSecretsUpdateResponseSchema, {}) },
    );
    const { wrapper } = makeWrapper(transport);
    const { result } = renderHook(() => useUpdatePrivateSecret(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(input)).rejects.toThrow(
        'Update response missing object',
      );
    });

    expect(result.current.isError).toBe(true);
  });

  it('rejects a stale version in the default private Secrets mock', async () => {
    const transport = createMockConnectTransport({
      privateSecrets: [makeSecret('secret-1', 7)],
    });
    const { wrapper } = makeWrapper(transport);
    const { result } = renderHook(() => useApiFetch(PrivateSecrets), { wrapper });

    await act(async () => {
      await expect(
        result.current.update({
          object: create(PrivateSecretSchema, {
            id: 'secret-1',
            metadata: { version: 6, description: 'stale update' },
          }),
          updateMask: { paths: ['metadata.description'] },
          lock: true,
        }),
      ).rejects.toMatchObject({ code: Code.FailedPrecondition });
    });
  });
});
