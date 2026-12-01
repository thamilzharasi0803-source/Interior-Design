import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { 
  Compass, 
  Layers, 
  FolderHeart, 
  LayoutDashboard, 
  Search, 
  Menu, 
  X, 
  LogOut, 
  User, 
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const navLinks = [
    { name: 'Catalogue', path: '/catalogue', icon: Layers },
    { name: 'Room Designer', path: '/designer', icon: Compass },
    { name: 'My Designs', path: '/designs', icon: FolderHeart },
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  ];

  return (
    <header className="sticky top-0 z-40 bg-ivory/90 backdrop-blur-md border-b border-beige-300/80 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-3 group">
            <div className="w-10 h-10 rounded-xl bg-charcoal text-ivory flex items-center justify-center shadow-soft transition-transform group-hover:scale-105 group-hover:bg-olive-600">
              <span className="font-serif font-bold text-lg tracking-wider">AR</span>
            </div>
            <div className="flex flex-col">
              <span className="font-serif font-bold text-xl tracking-tight text-charcoal group-hover:text-olive-700 transition-colors">
                AR Interior Designer
              </span>
              <span className="text-[10px] uppercase tracking-widest text-charcoal-muted font-medium">
                Scandinavian Studio
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-1 lg:space-x-2">
            {navLinks.map((link) => {
              const Icon = link.icon;
              return (
                <NavLink
                  key={link.path}
                  to={link.path}
                  className={({ isActive }) =>
                    `flex items-center space-x-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-beige-200 text-charcoal shadow-sm'
                        : 'text-charcoal-muted hover:text-charcoal hover:bg-beige-100'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 text-olive-600" />
                  <span>{link.name}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right Action Section */}
          <div className="hidden md:flex items-center space-x-3">
            <Link
              to="/designer"
              className="hidden lg:flex items-center space-x-2 px-4 py-2 bg-olive-500 hover:bg-olive-600 text-white rounded-full text-sm font-medium transition-all shadow-sm hover:shadow group"
            >
              <Sparkles className="w-4 h-4 transition-transform group-hover:rotate-12" />
              <span>Start Designing</span>
            </Link>

            {isAuthenticated ? (
              <div className="flex items-center space-x-3 pl-2 border-l border-beige-300">
                <Link
                  to="/dashboard"
                  className="flex items-center space-x-2 p-1.5 pr-3 rounded-full hover:bg-beige-100 transition-colors"
                  title="View Profile"
                >
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-8 h-8 rounded-full object-cover border border-olive-400"
                  />
                  <div className="text-left hidden xl:block">
                    <p className="text-xs font-semibold text-charcoal leading-none">{user.name}</p>
                    <p className="text-[10px] text-charcoal-muted leading-tight mt-0.5">{user.role}</p>
                  </div>
                </Link>
                <button
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  className="p-2 text-charcoal-muted hover:text-charcoal rounded-full hover:bg-beige-100 transition-colors"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm font-medium text-charcoal hover:text-olive-700 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-sm font-medium bg-charcoal text-ivory hover:bg-charcoal-light rounded-full transition-all shadow-sm"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden items-center space-x-2">
            <Link
              to="/designer"
              className="p-2 text-olive-700 bg-beige-200 rounded-full"
              title="Designer"
            >
              <Compass className="w-5 h-5" />
            </Link>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-charcoal hover:bg-beige-200 transition-colors"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-beige-300 bg-ivory/98 px-4 pt-3 pb-6 space-y-3 animate-fadeIn">
          <div className="grid grid-cols-1 gap-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              return (
                <NavLink
                  key={link.path}
                  to={link.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center space-x-3 px-4 py-3 rounded-xl text-base font-medium transition-colors ${
                      isActive
                        ? 'bg-beige-200 text-charcoal'
                        : 'text-charcoal-muted hover:bg-beige-100 hover:text-charcoal'
                    }`
                  }
                >
                  <Icon className="w-5 h-5 text-olive-600" />
                  <span>{link.name}</span>
                </NavLink>
              );
            })}
          </div>

          <div className="pt-4 border-t border-beige-300 space-y-3">
            <Link
              to="/designer"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center space-x-2 w-full py-3 bg-olive-500 text-white rounded-xl font-medium shadow-sm"
            >
              <Sparkles className="w-5 h-5" />
              <span>Open Room Designer</span>
            </Link>

            {isAuthenticated ? (
              <div className="flex items-center justify-between p-3 bg-beige-100 rounded-xl">
                <div className="flex items-center space-x-3">
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-10 h-10 rounded-full object-cover border border-olive-400"
                  />
                  <div>
                    <p className="text-sm font-semibold text-charcoal">{user.name}</p>
                    <p className="text-xs text-charcoal-muted">{user.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                    navigate('/');
                  }}
                  className="p-2 text-charcoal-muted hover:text-charcoal"
                  title="Sign Out"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 text-center text-sm font-medium border border-beige-400 rounded-xl text-charcoal hover:bg-beige-200"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 text-center text-sm font-medium bg-charcoal text-ivory rounded-xl hover:bg-charcoal-light"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
