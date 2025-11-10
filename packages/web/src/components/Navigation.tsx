'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';

interface User {
  id: string;
  username: string;
  discriminator: string;
  avatar: string | null;
}

export default function Navigation() {
  const [user, setUser] = useState<User | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    async function loadUser() {
      try {
        const userData = await api.getMe();
        setUser(userData);
      } catch (err) {
        // Not authenticated, that's fine
        setUser(null);
      }
    }
    loadUser();
  }, []);

  const handleLogout = async () => {
    try {
      await api.logout();
      router.push('/');
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  // Don't show navigation on landing page
  if (pathname === '/') {
    return null;
  }

  return (
    <>
      <nav className="bg-gray-900 border-b border-gray-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16">
            {/* Logo and Title */}
            <div className="flex items-center">
              <Link
                href="/dashboard"
                className="flex items-center space-x-2 sm:space-x-3"
              >
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-discord-blurple flex items-center justify-center font-bold text-base sm:text-lg">
                  DB
                </div>
                <span className="text-lg sm:text-xl font-bold hidden xs:inline">
                  Discord Bot
                </span>
              </Link>
            </div>

            {/* Desktop User Info and Logout */}
            {user && (
              <div className="hidden md:flex items-center space-x-4">
                <div className="text-right">
                  <p className="text-sm font-medium text-white">
                    {user.username}
                  </p>
                  <p className="text-xs text-gray-400">#{user.discriminator}</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="btn btn-secondary text-sm"
                >
                  Logout
                </button>
              </div>
            )}

            {/* Mobile Menu Button */}
            {user && (
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors touch-manipulation"
                aria-label="Toggle menu"
              >
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  {mobileMenuOpen ? (
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  ) : (
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 6h16M4 12h16M4 18h16"
                    />
                  )}
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Menu Dropdown */}
        {user && mobileMenuOpen && (
          <div className="md:hidden border-t border-gray-800 bg-gray-900">
            <div className="px-4 py-4 space-y-4">
              <div className="flex items-center space-x-3 pb-4 border-b border-gray-800">
                <div className="w-12 h-12 rounded-full bg-discord-blurple flex items-center justify-center font-bold text-lg">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="text-base font-medium text-white">
                    {user.username}
                  </p>
                  <p className="text-sm text-gray-400">#{user.discriminator}</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="w-full btn btn-danger text-base py-3 touch-manipulation"
              >
                Logout
              </button>
            </div>
          </div>
        )}
      </nav>
    </>
  );
}
