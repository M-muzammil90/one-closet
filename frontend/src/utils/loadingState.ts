export type ResourceLoadStatus = 'idle' | 'loading' | 'success' | 'empty' | 'error';

export function resolveCollectionStatus(items: readonly unknown[]): ResourceLoadStatus {
  return items.length > 0 ? 'success' : 'empty';
}

export function isResourcePending(status: ResourceLoadStatus): boolean {
  return status === 'idle' || status === 'loading';
}

export function createResourceStatusMap<T extends string>(
  keys: readonly T[],
  initial: ResourceLoadStatus = 'idle'
): Record<T, ResourceLoadStatus> {
  return keys.reduce(
    (acc, key) => {
      acc[key] = initial;
      return acc;
    },
    {} as Record<T, ResourceLoadStatus>
  );
}
