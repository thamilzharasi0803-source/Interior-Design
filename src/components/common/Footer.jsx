import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight, CheckCircle2, ShieldCheck, HeartHandshake, Eye } from 'lucide-react';

export const Footer = () => {
  const [subscribedEmail, setSubscribedEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (!subscribedEmail) return;
    setSubscribed(true);
  };

  return (
    <footer className="bg-beige-200/80 border-t border-beige-300 text-charcoal">
      {/* Top Value Proposition Strip */}
      <div className="border-b border-beige-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center md:text-left">
            <div className="flex items-center space-x-4 justify-center md:justify-start">
              <div className="w-12 h-12 rounded-2xl bg-ivory flex items-center justify-center text-olive-600 shadow-soft">
                <Eye className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-semibold text-sm">Interactive 3D & AR-ready previews</h4>
                <p className="text-xs text-charcoal-muted">AR depends on a valid model asset and compatible device</p>
              </div>
            </div>

            <div className="flex items-center space-x-4 justify-center md:justify-start">
              <div className="w-12 h-12 rounded-2xl bg-ivory flex items-center justify-center text-olive-600 shadow-soft">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-semibold text-sm">Authentic Craftsmanship</h4>
                <p className="text-xs text-charcoal-muted">FSC-certified European hardwoods & organic linens</p>
              </div>
            </div>

            <div className="flex items-center space-x-4 justify-center md:justify-start">
              <div className="w-12 h-12 rounded-2xl bg-ivory flex items-center justify-center text-olive-600 shadow-soft">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-semibold text-sm">Scandinavian Studio</h4>
                <p className="text-xs text-charcoal-muted">Designed in Copenhagen, Stockholm & Helsinki</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-charcoal text-ivory flex items-center justify-center font-serif font-bold text-base">
                AR
              </div>
              <span className="font-serif font-bold text-xl text-charcoal">
                AR Interior Designer
              </span>
            </div>
            <p className="text-sm text-charcoal-muted max-w-sm leading-relaxed">
              Curating thoughtful, quiet spaces with interactive 2D and 3D room planning. Compatible furniture assets can also launch a real device-supported AR experience.
            </p>
            <div className="pt-2">
              <span className="inline-flex items-center space-x-2 text-xs font-medium px-3 py-1.5 rounded-full bg-olive-100 text-olive-800">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Phase 1 Studio Edition</span>
              </span>
            </div>
          </div>

          {/* Quick Navigation */}
          <div>
            <h5 className="font-semibold text-sm text-charcoal tracking-wide mb-4">
              Explore
            </h5>
            <ul className="space-y-2.5 text-sm text-charcoal-muted">
              <li>
                <Link to="/catalogue" className="hover:text-charcoal transition-colors">
                  Furniture Catalogue
                </Link>
              </li>
              <li>
                <Link to="/designer" className="hover:text-charcoal transition-colors">
                  Interactive Room Designer
                </Link>
              </li>
              <li>
                <Link to="/designs" className="hover:text-charcoal transition-colors">
                  Saved Room Designs
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-charcoal transition-colors">
                  Designer Dashboard
                </Link>
              </li>
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h5 className="font-semibold text-sm text-charcoal tracking-wide mb-4">
              Collections
            </h5>
            <ul className="space-y-2.5 text-sm text-charcoal-muted">
              <li>
                <Link to="/catalogue?category=sofas" className="hover:text-charcoal transition-colors">
                  Sofas & Modular
                </Link>
              </li>
              <li>
                <Link to="/catalogue?category=chairs" className="hover:text-charcoal transition-colors">
                  Lounge & Dining Chairs
                </Link>
              </li>
              <li>
                <Link to="/catalogue?category=tables" className="hover:text-charcoal transition-colors">
                  Tables & Travertine
                </Link>
              </li>
              <li>
                <Link to="/catalogue?category=beds" className="hover:text-charcoal transition-colors">
                  Platform Beds
                </Link>
              </li>
              <li>
                <Link to="/catalogue?category=cupboards" className="hover:text-charcoal transition-colors">
                  Sideboards & Credenzas
                </Link>
              </li>
            </ul>
          </div>

          {/* Newsletter / Journal */}
          <div>
            <h5 className="font-semibold text-sm text-charcoal tracking-wide mb-4">
              Nordic Journal
            </h5>
            <p className="text-xs text-charcoal-muted mb-3 leading-relaxed">
              Bi-weekly dispatches on spatial architecture, tactile materials, and Scandinavian lifestyle.
            </p>
            {subscribed ? (
              <div className="flex items-center space-x-2 text-olive-700 text-xs py-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>Tak! You are subscribed.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="space-y-2">
                <input
                  type="email"
                  value={subscribedEmail}
                  onChange={(e) => setSubscribedEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  className="w-full px-3 py-2 bg-ivory text-xs rounded-lg border border-beige-300 focus:outline-none focus:border-olive-500"
                />
                <button
                  type="submit"
                  className="w-full py-2 bg-charcoal text-ivory text-xs font-medium rounded-lg hover:bg-charcoal-light transition-colors flex items-center justify-center space-x-1"
                >
                  <span>Subscribe</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </div>

        </div>

        {/* Bottom credits */}
        <div className="mt-12 pt-8 border-t border-beige-300/80 flex flex-col sm:flex-row items-center justify-between text-xs text-charcoal-muted gap-4">
          <p>© 2026 AR Interior Designer. All rights reserved.</p>
          <div className="flex items-center space-x-6">
            <span className="hover:text-charcoal cursor-pointer">Privacy Policy</span>
            <span className="hover:text-charcoal cursor-pointer">Terms of Service</span>
            <span className="hover:text-charcoal cursor-pointer">Spatial Calibration</span>
          </div>
        </div>

      </div>
    </footer>
  );
};
