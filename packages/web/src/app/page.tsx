import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://guilds.divnectar.com/';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-8 sm:p-8">
      <div className="w-full max-w-2xl text-center">
        {/* Hero Title - Responsive text sizing */}
        <h1 className="text-4xl xs:text-5xl sm:text-6xl font-bold mb-4 sm:mb-6 bg-gradient-to-r from-discord-blurple to-discord-fuchsia bg-clip-text text-transparent leading-tight">
          Discord Bot Manager
        </h1>

        {/* Hero Description - Responsive text sizing */}
        <p className="text-base sm:text-xl text-gray-300 mb-6 sm:mb-8 px-2">
          Manage your Discord bot with an easy-to-use web panel. Configure plugins, customize
          settings, and more!
        </p>

        {/* CTA Buttons - Stack on mobile, side-by-side on tablet+ */}
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center max-w-md mx-auto sm:max-w-none">
          <a
            href={`${API_URL}/auth/discord`}
            className="btn btn-primary w-full sm:w-auto text-base sm:text-lg px-6 sm:px-8 inline-flex items-center justify-center gap-2"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515a.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0a12.64 12.64 0 0 0-.617-1.25a.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057a19.9 19.9 0 0 0 5.993 3.03a.078.078 0 0 0 .084-.028a14.09 14.09 0 0 0 1.226-1.994a.076.076 0 0 0-.041-.106a13.107 13.107 0 0 1-1.872-.892a.077.077 0 0 1-.008-.128a10.2 10.2 0 0 0 .372-.292a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127a12.299 12.299 0 0 1-1.873.892a.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028a19.839 19.839 0 0 0 6.002-3.03a.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419c0-1.333.956-2.419 2.157-2.419c1.21 0 2.176 1.096 2.157 2.42c0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419c0-1.333.955-2.419 2.157-2.419c1.21 0 2.176 1.096 2.157 2.42c0 1.333-.946 2.418-2.157 2.418z" />
            </svg>
            Login with Discord
          </a>

          <Link
            href="/dashboard"
            className="btn btn-secondary w-full sm:w-auto text-base sm:text-lg px-6 sm:px-8"
          >
            View Dashboard
          </Link>
        </div>

        {/* Feature Cards - Stack on mobile, 3 columns on desktop */}
        <div className="mt-12 sm:mt-16 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
          <div className="card">
            <h3 className="text-lg sm:text-xl font-bold mb-2">Easy Configuration</h3>
            <p className="text-sm sm:text-base text-gray-400">
              Configure plugins through a beautiful web interface - no code required
            </p>
          </div>
          <div className="card">
            <h3 className="text-lg sm:text-xl font-bold mb-2">Modular Plugins</h3>
            <p className="text-sm sm:text-base text-gray-400">
              Enable only the features you need with our plugin system
            </p>
          </div>
          <div className="card sm:col-span-2 md:col-span-1">
            <h3 className="text-lg sm:text-xl font-bold mb-2">Real-time Updates</h3>
            <p className="text-sm sm:text-base text-gray-400">
              Changes take effect immediately without restarting the bot
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
