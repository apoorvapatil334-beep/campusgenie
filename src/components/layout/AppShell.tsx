import {
  BookOpen,
  Building2,
  FileText,
  GraduationCap,
  History,
  Home,
  LayoutDashboard,
  LifeBuoy,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  QrCode,
  Sun,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES, ROUTE_TITLES, getDashboardRouteForRole } from '../../config/routes.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import { useLanguage } from '../../hooks/useLanguage.tsx';
import { useTheme } from '../../hooks/useTheme.ts';
import { getLocalChatSessions, type LocalChatSession } from '../../services/offlineChatbot.ts';
import type { UserRole } from '../../types/index.ts';
import { formatRoleLabel } from '../../utils/formatters.ts';
import { LanguageSelector } from '../ui/LanguageSelector.tsx';
import { CampusLogo } from './CampusLogo.tsx';
import { HelpSupportModal } from './HelpSupportModal.tsx';
import { ShareModal } from './ShareModal.tsx';

interface NavGroup {
  label: string;
  items: Array<{
    to: string;
    label: string;
    icon: ReactNode;
  }>;
}

function buildRoleNavGroups(role: UserRole | null, isVerified: boolean): NavGroup[] {
  if (!role || !isVerified) {
    return [
      {
        label: 'Explore',
        items: [
          { to: ROUTES.HOME, label: 'Home', icon: <Home className="h-4 w-4" /> },
          { to: ROUTES.CAMPUS_INFO, label: 'Campus Information', icon: <Building2 className="h-4 w-4" /> },
        ],
      },
    ];
  }

  if (role === 'admin') {
    return [
      {
        label: 'Administration',
        items: [
          { to: ROUTES.ADMIN_DASHBOARD, label: 'Admin Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
          { to: ROUTES.ADMIN, label: 'Role Management', icon: <ShieldCheck className="h-4 w-4" /> },
          { to: ROUTES.CAMPUS_INFO, label: 'Campus Information', icon: <Building2 className="h-4 w-4" /> },
        ],
      },
      {
        label: 'AI Assistants',
        items: [
          { to: ROUTES.HOME, label: 'Home Overview', icon: <Home className="h-4 w-4" /> },
          { to: ROUTES.CHATBOT, label: 'AI Chatbot', icon: <MessageSquare className="h-4 w-4" /> },
          { to: ROUTES.PDF_ANALYZER, label: 'PDF Analyzer', icon: <FileText className="h-4 w-4" /> },
          { to: ROUTES.VOICE_ASSISTANT, label: 'Voice Assistant', icon: <Mic className="h-4 w-4" /> },
          { to: ROUTES.SMART_CAMPUS, label: 'Smart Campus Hub', icon: <Sparkles className="h-4 w-4" /> },
        ],
      },
      {
        label: 'Preferences',
        items: [{ to: ROUTES.SETTINGS, label: 'Settings', icon: <Settings className="h-4 w-4" /> }],
      },
    ];
  }

  if (role === 'faculty') {
    return [
      {
        label: 'Faculty Workspace',
        items: [
          { to: ROUTES.FACULTY_DASHBOARD, label: 'Faculty Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
          { to: ROUTES.CAMPUS_INFO, label: 'Campus Information', icon: <Building2 className="h-4 w-4" /> },
        ],
      },
      {
        label: 'Teaching & AI Tools',
        items: [
          { to: ROUTES.HOME, label: 'Home Overview', icon: <Home className="h-4 w-4" /> },
          { to: ROUTES.CHATBOT, label: 'AI Chatbot', icon: <MessageSquare className="h-4 w-4" /> },
          { to: ROUTES.PDF_ANALYZER, label: 'PDF Analyzer', icon: <FileText className="h-4 w-4" /> },
          { to: ROUTES.STUDY_ASSISTANT, label: 'Study Assistant', icon: <BookOpen className="h-4 w-4" /> },
          { to: ROUTES.VOICE_ASSISTANT, label: 'Voice Assistant', icon: <Mic className="h-4 w-4" /> },
          { to: ROUTES.SMART_CAMPUS, label: 'Smart Campus Hub', icon: <Sparkles className="h-4 w-4" /> },
        ],
      },
      {
        label: 'Preferences',
        items: [{ to: ROUTES.SETTINGS, label: 'Settings', icon: <Settings className="h-4 w-4" /> }],
      },
    ];
  }

  return [
    {
      label: 'Student Workspace',
      items: [
        { to: ROUTES.STUDENT_DASHBOARD, label: 'Student Dashboard', icon: <GraduationCap className="h-4 w-4" /> },
        { to: ROUTES.CAMPUS_INFO, label: 'Campus Information', icon: <Building2 className="h-4 w-4" /> },
      ],
    },
    {
      label: 'Learning Assistants',
      items: [
        { to: ROUTES.HOME, label: 'Home Overview', icon: <Home className="h-4 w-4" /> },
        { to: ROUTES.CHATBOT, label: 'AI Chatbot', icon: <MessageSquare className="h-4 w-4" /> },
        { to: ROUTES.STUDY_ASSISTANT, label: 'Study Assistant', icon: <BookOpen className="h-4 w-4" /> },
        { to: ROUTES.PDF_ANALYZER, label: 'PDF Analyzer', icon: <FileText className="h-4 w-4" /> },
        { to: ROUTES.VOICE_ASSISTANT, label: 'Voice Assistant', icon: <Mic className="h-4 w-4" /> },
        { to: ROUTES.SMART_CAMPUS, label: 'Smart Campus Hub', icon: <Sparkles className="h-4 w-4" /> },
      ],
    },
    {
      label: 'Preferences',
      items: [{ to: ROUTES.SETTINGS, label: 'Settings', icon: <Settings className="h-4 w-4" /> }],
    },
  ];
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [chatHistory, setChatHistory] = useState<LocalChatSession[]>([]);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, isEmailVerified, isBootstrappedAdmin, logout } = useAuth();
  const { language, setLanguage } = useLanguage();
  const { theme, toggleTheme } = useTheme(profile?.theme);

  const effectiveRole: UserRole | null = user
    ? isBootstrappedAdmin
      ? 'admin'
      : profile?.role || 'student'
    : null;
  const dashboardRoute = getDashboardRouteForRole(effectiveRole, isBootstrappedAdmin);
  const navGroups = buildRoleNavGroups(effectiveRole, isEmailVerified);

  const currentTitle = ROUTE_TITLES[location.pathname] || 'CampusGenie';
  const activeSessionQuery = new URLSearchParams(location.search).get('session');

  useEffect(() => {
    const items = getLocalChatSessions();
    setChatHistory(items.slice(0, 8));

    const handler = () => {
      const updated = getLocalChatSessions();
      setChatHistory(updated.slice(0, 8));
    };
    window.addEventListener('campusgenie:sessions-updated', handler);
    return () => window.removeEventListener('campusgenie:sessions-updated', handler);
  }, []);

  const handleNewChat = (closeDrawer?: () => void) => {
    closeDrawer?.();
    navigate(`${ROUTES.CHATBOT}?new=${Date.now()}`);
  };

  const handleOpenSession = (sessionId: string, closeDrawer?: () => void) => {
    closeDrawer?.();
    navigate(`${ROUTES.CHATBOT}?session=${encodeURIComponent(sessionId)}`);
  };

  const handleLogout = async () => {
    await logout();
    navigate(ROUTES.HOME);
  };

  const userInitials = (profile?.displayName || user?.displayName || user?.email || 'CG')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const avatarSrc = profile?.photoUrl || user?.photoURL || '';

  const renderSidebarBody = (onNavigate?: () => void) => (
    <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {user && isEmailVerified && (
        <button
          type="button"
          onClick={() => handleNewChat(onNavigate)}
          className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 transition-all shadow-xs cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Chat</span>
        </button>
      )}

      {navGroups.map((group) => (
        <div key={group.label}>
          <p className="px-3 text-xs font-medium text-slate-400 dark:text-slate-500">
            {group.label}
          </p>
          <ul className="mt-1.5 space-y-1">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === ROUTES.HOME}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`
                  }
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <div>
        <div className="px-3 flex items-center justify-between text-xs font-medium text-slate-400 dark:text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <History className="h-3.5 w-3.5" />
            <span>Chat History</span>
          </span>
        </div>
        {chatHistory.length === 0 ? (
          <p className="mt-2 px-3 text-xs text-slate-500 dark:text-slate-400">
            No offline chat threads yet.
          </p>
        ) : (
          <ul className="mt-1.5 space-y-1">
            {chatHistory.map((session) => {
              const isSelected = location.pathname === ROUTES.CHATBOT && activeSessionQuery === session.id;
              return (
                <li key={session.id}>
                  <button
                    type="button"
                    onClick={() => handleOpenSession(session.id, onNavigate)}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors truncate cursor-pointer ${
                      isSelected
                        ? 'bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {session.title}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 px-2 space-y-3">
        <LanguageSelector
          id="sidebar-language"
          label="Language"
          value={language}
          onChange={setLanguage}
        />
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            setHelpOpen(true);
          }}
          className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
        >
          <LifeBuoy className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <span>Help and Support</span>
        </button>
      </div>
    </div>
  );

  const renderUserFooter = (onNavigate?: () => void) => (
    <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
      {user ? (
        <div className="flex items-center justify-between gap-2">
          <Link
            to={ROUTES.SETTINGS}
            onClick={onNavigate}
            className="flex items-center gap-2.5 min-w-0 group"
          >
            {avatarSrc && !avatarFailed ? (
              <img
                src={avatarSrc}
                alt={profile?.displayName || user.displayName || 'User'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-8 w-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {userInitials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">
                {profile?.displayName || user.displayName || user.email}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {profile ? formatRoleLabel(isBootstrappedAdmin ? 'admin' : profile.role) : 'Pending Verification'}
              </p>
            </div>
          </Link>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Link
              to={ROUTES.LOGIN}
              onClick={onNavigate}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </Link>
            <Link
              to={ROUTES.REGISTER}
              onClick={onNavigate}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Register</span>
            </Link>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200 dark:border-slate-800">
          <Link to={ROUTES.HOME} className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <CampusLogo size={28} />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              CampusGenie
            </span>
          </Link>
        </div>

        {renderSidebarBody()}
        {renderUserFooter()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <Link
                to={ROUTES.HOME}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
              >
                <CampusLogo size={26} />
                <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  CampusGenie
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarBody(() => setMobileMenuOpen(false))}
            {renderUserFooter(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: 3 zones */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm whitespace-nowrap shrink-0">
              <span className="font-display font-semibold text-slate-900 dark:text-white lg:hidden">
                CampusGenie
              </span>
              <span className="hidden lg:inline text-slate-400 dark:text-slate-500">CampusGenie</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
              <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                {currentTitle}
              </span>
            </div>
          </div>

          <nav aria-label="Quick navigation" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {user && isEmailVerified ? (
              <>
                <NavLink
                  to={dashboardRoute}
                  className={({ isActive }) =>
                    `whitespace-nowrap shrink-0 transition-colors hover:text-blue-600 dark:hover:text-blue-400 ${
                      isActive ? 'text-blue-600 dark:text-blue-400' : ''
                    }`
                  }
                >
                  Dashboard
                </NavLink>
                <NavLink
                  to={ROUTES.CHATBOT}
                  className={({ isActive }) =>
                    `whitespace-nowrap shrink-0 transition-colors hover:text-blue-600 dark:hover:text-blue-400 ${
                      isActive ? 'text-blue-600 dark:text-blue-400' : ''
                    }`
                  }
                >
                  AI Chat
                </NavLink>
                <NavLink
                  to={ROUTES.CAMPUS_INFO}
                  className={({ isActive }) =>
                    `whitespace-nowrap shrink-0 transition-colors hover:text-blue-600 dark:hover:text-blue-400 ${
                      isActive ? 'text-blue-600 dark:text-blue-400' : ''
                    }`
                  }
                >
                  Campus Info
                </NavLink>
                {effectiveRole !== 'admin' ? (
                  <NavLink
                    to={ROUTES.STUDY_ASSISTANT}
                    className={({ isActive }) =>
                      `whitespace-nowrap shrink-0 transition-colors hover:text-blue-600 dark:hover:text-blue-400 ${
                        isActive ? 'text-blue-600 dark:text-blue-400' : ''
                      }`
                    }
                  >
                    Study
                  </NavLink>
                ) : (
                  <NavLink
                    to={ROUTES.ADMIN}
                    className={({ isActive }) =>
                      `whitespace-nowrap shrink-0 transition-colors hover:text-blue-600 dark:hover:text-blue-400 ${
                        isActive ? 'text-blue-600 dark:text-blue-400' : ''
                      }`
                    }
                  >
                    Roles
                  </NavLink>
                )}
                <NavLink
                  to={ROUTES.PDF_ANALYZER}
                  className={({ isActive }) =>
                    `whitespace-nowrap shrink-0 transition-colors hover:text-blue-600 dark:hover:text-blue-400 ${
                      isActive ? 'text-blue-600 dark:text-blue-400' : ''
                    }`
                  }
                >
                  PDF Analyzer
                </NavLink>
              </>
            ) : (
              <>
                <NavLink
                  to={ROUTES.HOME}
                  end
                  className={({ isActive }) =>
                    `whitespace-nowrap shrink-0 transition-colors hover:text-blue-600 dark:hover:text-blue-400 ${
                      isActive ? 'text-blue-600 dark:text-blue-400' : ''
                    }`
                  }
                >
                  Home
                </NavLink>
                <NavLink
                  to={ROUTES.CAMPUS_INFO}
                  className={({ isActive }) =>
                    `whitespace-nowrap shrink-0 transition-colors hover:text-blue-600 dark:hover:text-blue-400 ${
                      isActive ? 'text-blue-600 dark:text-blue-400' : ''
                    }`
                  }
                >
                  Campus Info
                </NavLink>
                <NavLink
                  to={ROUTES.REGISTER}
                  className={({ isActive }) =>
                    `whitespace-nowrap shrink-0 transition-colors hover:text-blue-600 dark:hover:text-blue-400 ${
                      isActive ? 'text-blue-600 dark:text-blue-400' : ''
                    }`
                  }
                >
                  Register
                </NavLink>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              title="Share live link & QR code"
              aria-label="Share application"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <QrCode className="h-4 w-4" />
            </button>
            {user && isEmailVerified ? (
              <Link
                to={location.pathname === dashboardRoute ? ROUTES.SETTINGS : dashboardRoute}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>{location.pathname === dashboardRoute ? 'Account Settings' : 'My Dashboard'}</span>
              </Link>
            ) : (
              <Link
                to={ROUTES.LOGIN}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <p>CampusGenie · One Platform. Every Campus Need. Powered by AI.</p>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer text-blue-600 dark:text-blue-400 font-medium"
              >
                Share & QR Code
              </button>
              <Link to={ROUTES.CAMPUS_INFO} className="hover:text-slate-800 dark:hover:text-slate-200">
                Directory
              </Link>
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Help & Support
              </button>
              <Link to={ROUTES.SETTINGS} className="hover:text-slate-800 dark:hover:text-slate-200">
                Preferences
              </Link>
            </div>
          </div>
        </footer>
      </div>

      <HelpSupportModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} />
    </div>
  );
}
