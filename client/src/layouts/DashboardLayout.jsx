import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, ExternalLink } from 'lucide-react';
import { JalifyLogo } from '../components/ui/JalifyLogo';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';

export function DashboardLayout({ title, subtitle, navItems = [] }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await logout();
      navigate('/login');
    } catch {
      setLogoutError('Could not log out. Check your connection and try again.');
    }
  };

  const renderNav = (onNavigate) => (
    <nav className="space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#EAF1FC] text-[#315EAA]'
                  : 'text-[#687385] hover:bg-[#F7F8FA] hover:text-[#171A21]'
              }`
            }
          >
            {Icon && <Icon className="h-4 w-4 shrink-0" />}
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#171A21]">
      <header className="sticky top-0 z-30 h-16 border-b border-[#E7EAF0] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label="Toggle sidebar"
              className="lg:hidden p-2 rounded-lg border border-[#E7EAF0] text-[#171A21]"
            >
              {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <Link to="/">
              <JalifyLogo size="sm" />
            </Link>
            <span className="hidden sm:inline-block h-5 w-px bg-[#E7EAF0]" />
            <span className="hidden sm:inline-block text-sm font-medium text-[#687385]">{title}</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right leading-tight">
              <div className="text-sm font-medium text-[#171A21]">{user?.name}</div>
              <div className="text-xs text-[#687385]">{user?.email}</div>
            </div>
            <Link to="/" className="hidden md:inline-flex">
              <Button variant="ghost" size="sm">
                Public Site
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </Link>
            <Button variant="secondary" size="sm" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>
      </header>

      {logoutError && (
        <p role="alert" className="mx-auto mt-4 max-w-7xl px-4 text-sm text-[#C81E1E]">
          {logoutError}
        </p>
      )}

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex gap-6">
        <aside className="hidden lg:block w-60 shrink-0">
          <div className="sticky top-22 jalify-card p-3 space-y-4">
            <div className="px-2 pt-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#687385]">
                {subtitle || 'Navigation'}
              </div>
            </div>
            {renderNav()}
          </div>
        </aside>

        {drawerOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div className="w-64 bg-white border-r border-[#E7EAF0] p-4 space-y-4">
              <div className="flex items-center justify-between">
                <JalifyLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded-md text-[#687385]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderNav(() => setDrawerOpen(false))}
            </div>
            <div className="flex-1 bg-[#171A21]/30" onClick={() => setDrawerOpen(false)} />
          </div>
        )}

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
