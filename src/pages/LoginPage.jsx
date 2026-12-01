import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, ArrowRight, Sparkles, Check, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loginAsGuest } = useAuth();

  const [email, setEmail] = useState('astrid.dahl@scandinaviandesign.com');
  const [password, setPassword] = useState('scandipassword123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const from = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Please provide both your email and password.');
      return;
    }

    setLoading(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = () => {
    loginAsGuest();
    navigate('/designer');
  };

  return (
    <div className="min-h-[calc(100vh-80px)] flex bg-ivory">
      {/* Left Editorial Visual (Desktop) */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-beige-200 overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80"
          alt="Nordic Interior with Warm Ambient Light"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-charcoal/30 backdrop-blur-[1px]" />
        
        <div className="relative z-10 m-auto p-12 max-w-lg text-ivory">
          <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center mb-6">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <blockquote className="font-serif text-3xl font-normal leading-relaxed mb-4">
            "Simplicity is not the lack of clutter, that's simply a consequence. Simplicity is somehow essentially describing the purpose and place of an object."
          </blockquote>
          <p className="text-xs uppercase tracking-widest text-beige-200 font-semibold">
            — Scandinavian Architectural Manifesto
          </p>
        </div>
      </div>

      {/* Right Login Form Container */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 lg:p-16">
        <div className="max-w-md w-full space-y-8">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-olive-700 block mb-1">
              Member Sign In
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal">
              Welcome Back to AR Studio
            </h1>
            <p className="text-xs sm:text-sm text-charcoal-muted mt-2">
              Access your saved room layouts and interactive 3D furniture previews. Real AR depends on the selected model and device.
            </p>
          </div>

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl flex items-center space-x-2 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email Field */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-muted mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="designer@domain.com"
                  className="w-full pl-10 pr-4 py-3 bg-white text-xs sm:text-sm rounded-xl border border-beige-300 focus:outline-none focus:border-olive-500 shadow-sm"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                  Password
                </label>
                <span className="text-xs text-olive-700 hover:underline cursor-pointer">
                  Forgot password?
                </span>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-4 py-3 bg-white text-xs sm:text-sm rounded-xl border border-beige-300 focus:outline-none focus:border-olive-500 shadow-sm"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-charcoal hover:bg-charcoal-light text-ivory rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-luxury flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <span>{loading ? 'Authenticating...' : 'Sign In to Studio'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Guest Shortcut */}
          <div className="pt-2">
            <div className="relative flex items-center justify-center mb-4">
              <div className="border-t border-beige-300 w-full" />
              <span className="bg-ivory px-3 text-[11px] text-charcoal-muted uppercase tracking-wider">
                Or Continue As
              </span>
            </div>

            <button
              type="button"
              onClick={handleGuestLogin}
              className="w-full py-3 bg-beige-200 hover:bg-beige-300 border border-beige-300 text-charcoal rounded-xl text-xs font-semibold transition-colors flex items-center justify-center space-x-2"
            >
              <Sparkles className="w-3.5 h-3.5 text-olive-700" />
              <span>Explore as Guest Architect (Immediate Access)</span>
            </button>
          </div>

          {/* Registration Link */}
          <p className="text-center text-xs text-charcoal-muted">
            Don't have an account yet?{' '}
            <Link to="/register" className="font-semibold text-charcoal hover:text-olive-700 underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
