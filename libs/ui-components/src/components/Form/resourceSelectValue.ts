export interface ResourceSelectValue {
  id: string;
  name: string;
  tenant?: string;
}

export const emptyResourceSelectValue = (): ResourceSelectValue => ({ id: '', name: '' });
