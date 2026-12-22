export type Route =
  | { readonly name: 'home' }
  | { readonly name: 'level'; readonly number: number }
  | { readonly name: 'daily' }
  | { readonly name: 'cities' }
  | { readonly name: 'album' }
  | { readonly name: 'leaderboard' }
  | { readonly name: 'shop' }
  | { readonly name: 'settings' };

export interface Scene {
  readonly element: HTMLElement;
  destroy?(): void;
}
