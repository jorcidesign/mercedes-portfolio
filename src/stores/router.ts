import { atom } from 'nanostores';

export const currentPath = atom<string>('/');
export const footerVisible = atom<boolean>(true);
