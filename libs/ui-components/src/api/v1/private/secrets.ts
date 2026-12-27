import { create } from '@bufbuild/protobuf';
import { useMutation } from '@tanstack/react-query';

import {
  SecretSchema as PrivateSecretSchema,
  Secrets as PrivateSecrets,
} from '@osac/types/private';

import { useApiFetch } from '../../api-context';
import { useInvalidateServiceQueries } from '../../use-resource';
import { buildUpdateMaskPaths } from '../update-mask';

export interface UpdatePrivateSecretInput {
  id: string;
  version: number;
  changes: {
    metadata?: { description?: string };
    data?: Record<string, Uint8Array>;
  };
}

export const useUpdatePrivateSecret = () => {
  const client = useApiFetch(PrivateSecrets);
  const invalidateServiceQueries = useInvalidateServiceQueries();

  return useMutation({
    mutationFn: async ({ id, version, changes }: UpdatePrivateSecretInput) => {
      const object = create(PrivateSecretSchema, {
        id,
        ...changes,
        metadata: { version, ...changes.metadata },
      });
      const updateMask = {
        paths: buildUpdateMaskPaths(changes, { schema: PrivateSecretSchema }),
      };
      const response = await client.update({ object, updateMask, lock: true });
      if (!response.object) {
        throw new Error('Update response missing object');
      }
      return response.object;
    },
    onSuccess: () => invalidateServiceQueries(PrivateSecrets),
  });
};
