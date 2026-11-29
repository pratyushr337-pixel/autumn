import { Compass, Heart, Home, Library, ListMusic, Search } from 'lucide-react';
import type { NavSection, RouteState } from '../types/navigation';

interface MobileNavProps {
  route: RouteState;
  onNavigate: (route: RouteState) => void;
}

const MOBILE_ITEMS: { section: NavSection; label: string; icon: typeof Home }[] = [
  { section: 'home', label: 'Home', icon: Home },
  { section: 'search', label: 'Search', icon: Search },
  { section: 'explore', label: 'Explore', icon: Compass },
  { section: 'library', label: 'Library', icon: Library },
  { section: 'playlists', label: 'Playlists', icon: ListMusic },
  { section: 'favorites', label: 'Likes', icon: Heart },
];

export function MobileNav({ route, onNavigate }: MobileNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="relative grid min-h-14 w-full grid-cols-6 items-center border-t border-white/[0.08] bg-[#2e0d19]/95 py-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
    >
      {MOBILE_ITEMS.map(({ section, label, icon: Icon }) => {
        const isActive =
          route.section === section ||
          (section === 'playlists' && route.section === 'playlist');
        return (
          <button
            key={section}
            type="button"
            onClick={() => onNavigate({ section })}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none ${
              isActive
                ? 'text-[#f9bec7]'
                : 'text-[#f4b6c2]/65 hover:text-[#f7cad0]'
            }`}
          >
            <Icon
              className="h-[18px] w-[18px]"
              strokeWidth={isActive ? 2.25 : 1.75}
            />
            <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
