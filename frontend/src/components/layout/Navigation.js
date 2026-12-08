// components/layout/Navigation.js
// Desktop/tablet: sticky top tab bar. Phones: fixed bottom tab bar (thumb-reachable).
import React from 'react';
import { Home, FileText, User, BarChart3, Map, ShieldCheck } from 'lucide-react';

const navItems = [
  { id: 'feed', label: 'Feed', long: 'Issue Feed', icon: Home },
  { id: 'report', label: 'Report', long: 'Report Issue', icon: FileText },
  { id: 'my-issues', label: 'Mine', long: 'My Issues', icon: User },
  { id: 'analytics', label: 'Stats', long: 'Analytics', icon: BarChart3 },
  { id: 'map', label: 'Map', long: 'Map View', icon: Map }
];

function Navigation({ activeView, setActiveView, isAdmin = false }) {
  const items = isAdmin
    ? [...navItems, { id: 'admin', label: 'Admin', long: 'Admin', icon: ShieldCheck }]
    : navItems;
  return (
    <>
      <nav aria-label="Primary" className="hidden sm:block bg-white border-b sticky top-16 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-1 overflow-x-auto py-2">
            {items.map(item => (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                aria-current={activeView === item.id ? 'page' : undefined}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition whitespace-nowrap ${
                  activeView === item.id
                    ? 'bg-blue-50 text-blue-600 font-medium'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                <item.icon className="h-5 w-5" />
                <span>{item.long}</span>
              </button>
            ))}
          </div>
        </div>
      </nav>

      <nav
        aria-label="Primary"
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t shadow-lg grid"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)', gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map(item => (
          <button
            key={item.id}
            onClick={() => setActiveView(item.id)}
            aria-current={activeView === item.id ? 'page' : undefined}
            className={`flex flex-col items-center justify-center py-2 text-xs ${
              activeView === item.id ? 'text-blue-600 font-semibold' : 'text-gray-500'
            }`}
          >
            <item.icon className="h-6 w-6 mb-0.5" />
            {item.label}
          </button>
        ))}
      </nav>
    </>
  );
}

export default Navigation;
