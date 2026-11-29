export type NavSection =
  | 'home'
  | 'search'
  | 'explore'
  | 'library'
  | 'playlists'
  | 'favorites'
  | 'album'
  | 'playlist';

export interface RouteState {
  section: NavSection;
  id?: string | number;
}
