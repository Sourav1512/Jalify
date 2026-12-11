import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X, ArrowRight, LogOut, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { JalifyLogo } from '../components/ui/JalifyLogo';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { usePublicConfig } from '../context/PublicConfigContext';

const NAV_LINKS = [
  { label: 'Home', href: '/#home' },
  { label: 'About', href: '/#about' },
  { label: 'Internship Programs', href: '/#programs' },
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'FAQs', href: '/#faqs' },
  { label: 'Contact', href: '/#contact' },
];

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const { user, logout } = useAuth();
  const { branding } = usePublicConfig();
  const navigate = useNavigate();

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await logout();
      navigate('/');
    } catch {
      setLogoutError('Could not log out. Check your connection and try again.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#171A21]">
      <header className="sticky top-0 z-40 border-b border-[#E7EAF0] bg-white/95 backdrop-blur-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0" onClick={() => setMobileOpen(false)}>
            <JalifyLogo />
          </Link>

          <nav className="hidden lg:flex items-center gap-6" aria-label="Main Navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-[#687385] hover:text-[#171A21] transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-3">
            {user ? (
              <>
                <Link to={user.role === 'admin' ? '/admin' : '/dashboard'}>
                  <Button variant="secondary" size="sm">
                    {user.role === 'admin' ? (
                      <ShieldCheck className="h-4 w-4 text-[#315EAA]" />
                    ) : (
                      <LayoutDashboard className="h-4 w-4 text-[#315EAA]" />
                    )}
                    {user.role === 'admin' ? 'Admin Console' : 'Dashboard'}
                  </Button>
                </Link>
                {user.role === 'candidate' && (
                  <Link to="/apply">
                    <Button size="sm">
                      Apply Now
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                )}
                <Button variant="ghost" size="sm" onClick={handleLogout} title="Logout">
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Login
                  </Button>
                </Link>
                <Link to="/apply">
                  <Button size="sm">
                    Apply Now
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-lg border border-[#E7EAF0] text-[#171A21]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-[#E7EAF0] bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="py-1.5 text-sm font-medium text-[#687385] hover:text-[#171A21]"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="pt-3 border-t border-[#E7EAF0] flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to={user.role === 'admin' ? '/admin' : '/dashboard'}
                    onClick={() => setMobileOpen(false)}
                  >
                    <Button variant="secondary" className="w-full">
                      {user.role === 'admin' ? 'Admin Console' : 'Candidate Dashboard'}
                    </Button>
                  </Link>
                  <Button variant="ghost" className="w-full" onClick={handleLogout}>
                    Log out
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)}>
                    <Button variant="secondary" className="w-full">
                      Login
                    </Button>
                  </Link>
                  <Link to="/apply" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full">Apply Now</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {logoutError && (
        <p role="alert" className="mx-auto mt-4 max-w-6xl px-4 text-sm text-[#C81E1E]">
          {logoutError}
        </p>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[#E7EAF0] bg-[#F7F8FA] text-sm text-[#687385]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <JalifyLogo showTagline />
            <p className="max-w-md text-sm leading-relaxed text-[#687385]">
              {branding.description}
            </p>
            <p className="text-xs text-[#687385]">
              Support: <a href={`mailto:${branding.supportEmail}`} className="text-[#315EAA] hover:underline">{branding.supportEmail}</a>
            </p>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#171A21]">
              Opportunities
            </h4>
            <ul className="space-y-2">
              <li><a href="/#about" className="hover:text-[#171A21]">About {branding.companyName}</a></li>
              <li><a href="/#programs" className="hover:text-[#171A21]">Internship Programs</a></li>
              <li><a href="/#how-it-works" className="hover:text-[#171A21]">Selection Process</a></li>
              <li><a href="/#faqs" className="hover:text-[#171A21]">FAQs</a></li>
              <li><a href="/#contact" className="hover:text-[#171A21]">Contact Support</a></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#171A21]">
              Policies &amp; Terms
            </h4>
            <ul className="space-y-2">
              <li><NavLink to="/legal/privacy" className="hover:text-[#171A21]">Privacy Policy</NavLink></li>
              <li><NavLink to="/legal/terms" className="hover:text-[#171A21]">Terms and Conditions</NavLink></li>
              <li><NavLink to="/legal/refund" className="hover:text-[#171A21]">Refund &amp; Cancellation Policy</NavLink></li>
              <li><NavLink to="/login" className="hover:text-[#171A21]">Candidate Login</NavLink></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#E7EAF0] bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#687385]">
            <span>&copy; {new Date().getFullYear()} {branding.companyName}. All rights reserved.</span>
            <span>{branding.tagline} — Remote 3-Month Unpaid Internship Program</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default PublicLayout;
