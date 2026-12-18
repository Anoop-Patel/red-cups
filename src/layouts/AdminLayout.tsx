import {
  Avatar,
  Badge,
  Divider,
  Drawer,
  Fab,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Popover,
  Tooltip,
} from '@mui/material';
import {
  Bell,
  FlaskConical,
  KeyRound,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings as SettingsIcon,
  Sun,
  Ellipsis,
  CircleAlert,
  CircleCheck,
  Info,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChangePasswordDialog } from '@/components/ChangePasswordDialog';
import { Logo } from '@/components/Logo';
import { ErrorState } from '@/components/States';
import { APP_CONFIG, ROUTES } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';
import { useThemeMode } from '@/context/ThemeContext';
import { useNotifications } from '@/hooks/useNotifications';
import { useResponsive } from '@/hooks/useResponsive';
import { GlobalSearch, MobileSearchDialog } from './GlobalSearch';
import { MOBILE_MORE, MOBILE_PRIMARY, NAV_ITEMS, isActivePath } from './navItems';

const SIDEBAR_KEY = 'rc_sidebar_collapsed';

export function AdminLayout() {
  const { isMobile, isTablet } = useResponsive();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { admin, logout, isTestWorkspace } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const { error, refresh } = useData();
  const notifications = useNotifications();

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === '1');
  const [tabletOpen, setTabletOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileAnchor, setProfileAnchor] = useState<HTMLElement | null>(null);
  const [bellAnchor, setBellAnchor] = useState<HTMLElement | null>(null);
  const [seenCount, setSeenCount] = useState(0);
  const [passwordOpen, setPasswordOpen] = useState(false);

  useEffect(() => {
    setTabletOpen(false);
    setMoreOpen(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  const handleLogout = async () => {
    setProfileAnchor(null);
    setMoreOpen(false);
    await logout();
    navigate(ROUTES.login, { replace: true });
  };

  // Tablet: icon rail that expands as an overlay. Desktop: full sidebar, user-collapsible.
  const railOnly = isTablet ? !tabletOpen : collapsed;
  const toggleSidebar = () => {
    if (isTablet) setTabletOpen((o) => !o);
    else {
      setCollapsed((c) => {
        localStorage.setItem(SIDEBAR_KEY, c ? '0' : '1');
        return !c;
      });
    }
  };

  // Hidden on forms, settings and guest details (which has its own action bar)
  const showFab =
    isMobile &&
    !/\/(new|edit)$/.test(pathname) &&
    !/^\/guests\/[^/]+$/.test(pathname) &&
    !pathname.startsWith(ROUTES.settings);
  const unread = Math.max(0, notifications.length - seenCount);

  return (
    <div className={`rc-shell ${isMobile ? 'rc-shell--mobile' : ''} ${railOnly ? 'rc-shell--rail' : ''} ${isTablet ? 'rc-shell--tablet' : ''}`}>
      {!isMobile && (
        <>
          {isTablet && tabletOpen && <div className="rc-scrim" onClick={() => setTabletOpen(false)} aria-hidden />}
          <aside className={`rc-sidebar ${railOnly ? 'is-rail' : ''} ${isTablet && tabletOpen ? 'is-overlay' : ''}`} aria-label="Main navigation">
            <div className="rc-sidebar__brand">
              <Logo compact={railOnly} />
            </div>
            <nav className="rc-sidebar__nav">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const link = (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    // plain string (not a function): MUI Tooltip merges className when cloning
                    className={`rc-nav-link ${isActivePath(pathname, item.to) ? 'is-active' : ''}`}
                  >
                    <Icon size={20} aria-hidden />
                    <span className="rc-nav-link__label">{item.label}</span>
                  </NavLink>
                );
                return railOnly ? (
                  <Tooltip key={item.to} title={item.label} placement="right">
                    {link}
                  </Tooltip>
                ) : (
                  link
                );
              })}
            </nav>
            <button type="button" className="rc-nav-link rc-sidebar__collapse" onClick={toggleSidebar} aria-label={railOnly ? 'Expand sidebar' : 'Collapse sidebar'}>
              {railOnly ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
              <span className="rc-nav-link__label">Collapse</span>
            </button>
          </aside>
        </>
      )}

      <div className="rc-main">
        <header className="rc-topbar">
          {isMobile ? (
            <Logo size={30} />
          ) : (
            <div className="rc-topbar__search">
              <GlobalSearch />
            </div>
          )}
          <div className="rc-topbar__actions">
            {isMobile && (
              <IconButton aria-label="Search guests" onClick={() => setSearchOpen(true)}>
                <Search size={20} />
              </IconButton>
            )}
            {!isMobile && (
              <Tooltip title={mode === 'dark' ? 'Light mode' : 'Dark mode'}>
                <IconButton aria-label="Toggle dark mode" onClick={toggleMode}>
                  {mode === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
                </IconButton>
              </Tooltip>
            )}
            <IconButton
              aria-label={`Notifications${unread ? `, ${unread} new` : ''}`}
              onClick={(e) => {
                setBellAnchor(e.currentTarget);
                setSeenCount(notifications.length);
              }}
            >
              <Badge badgeContent={unread} color="error" max={9}>
                <Bell size={20} />
              </Badge>
            </IconButton>
            {isTestWorkspace && (
              <span className="rc-test-badge" title="Test workspace: sample data only, separate from real data">
                <FlaskConical size={14} /> Test
              </span>
            )}
            <IconButton aria-label="Account menu" onClick={(e) => setProfileAnchor(e.currentTarget)} className="rc-topbar__profile">
              <Avatar sx={{ width: 34, height: 34, bgcolor: 'primary.main', fontSize: 13, fontWeight: 700 }}>
                {admin?.avatarInitials ?? 'A'}
              </Avatar>
              {!isMobile && (
                <span className="rc-topbar__who">
                  <strong>{admin?.name}</strong>
                  <small>{isTestWorkspace ? 'Test workspace' : 'Administrator'}</small>
                </span>
              )}
            </IconButton>
          </div>
        </header>

        <main className="rc-content" id="main">
          {error ? <ErrorState message={error} onRetry={() => void refresh()} /> : <Outlet />}
        </main>
      </div>

      {isMobile && (
        <nav className="rc-bottom-nav" aria-label="Main navigation">
          {MOBILE_PRIMARY.map((item) => {
            const Icon = item.mobileIcon ?? item.icon;
            const active = isActivePath(pathname, item.to);
            return (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className={`rc-bottom-nav__item ${active ? 'is-active' : ''}`} aria-current={active ? 'page' : undefined}>
                <Icon size={22} aria-hidden />
                <span>{item.mobileLabel ?? item.label}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            className={`rc-bottom-nav__item ${MOBILE_MORE.some((m) => isActivePath(pathname, m.to)) ? 'is-active' : ''}`}
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
          >
            <Ellipsis size={22} aria-hidden />
            <span>More</span>
          </button>
        </nav>
      )}

      {showFab && (
        <Fab color="primary" aria-label="Add guest" className="rc-fab" onClick={() => navigate(ROUTES.guestNew)}>
          <Plus size={26} />
        </Fab>
      )}

      {/* Mobile "More" sheet */}
      <Drawer anchor="bottom" open={moreOpen} onClose={() => setMoreOpen(false)} slotProps={{ paper: { className: 'rc-sheet' } }}>
        <div className="rc-sheet__handle" aria-hidden />
        <ul className="rc-sheet__list">
          {MOBILE_MORE.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink to={item.to} className={`rc-sheet__item ${isActivePath(pathname, item.to) ? 'is-active' : ''}`}>
                  <Icon size={20} aria-hidden /> {item.label}
                </NavLink>
              </li>
            );
          })}
          <li>
            <button type="button" className="rc-sheet__item" onClick={toggleMode}>
              {mode === 'dark' ? <Sun size={20} /> : <Moon size={20} />} {mode === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
          </li>
          <li>
            <button type="button" className="rc-sheet__item rc-sheet__item--danger" onClick={() => void handleLogout()}>
              <LogOut size={20} /> Logout
            </button>
          </li>
        </ul>
      </Drawer>

      <MobileSearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ChangePasswordDialog open={passwordOpen} onClose={() => setPasswordOpen(false)} />

      {/* Profile menu */}
      <Menu
        anchorEl={profileAnchor}
        open={!!profileAnchor}
        onClose={() => setProfileAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { minWidth: 240 } } }}
      >
        <div className="rc-profile-head">
          <strong>{admin?.name}</strong>
          <small>{admin?.mobile ? `+91 ${admin.mobile}` : admin?.email}</small>
          {isTestWorkspace && <small className="rc-profile-head__ws">Test workspace · sample data only</small>}
        </div>
        <Divider />
        {isMobile && (
          <MenuItem onClick={toggleMode}>
            <ListItemIcon>{mode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</ListItemIcon>
            <ListItemText>{mode === 'dark' ? 'Light mode' : 'Dark mode'}</ListItemText>
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            setProfileAnchor(null);
            navigate(ROUTES.settings);
          }}
        >
          <ListItemIcon><SettingsIcon size={18} /></ListItemIcon>
          <ListItemText>Settings</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            setProfileAnchor(null);
            setPasswordOpen(true);
          }}
        >
          <ListItemIcon><KeyRound size={18} /></ListItemIcon>
          <ListItemText>Change password</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => void handleLogout()} sx={{ color: 'error.main' }}>
          <ListItemIcon sx={{ color: 'inherit' }}><LogOut size={18} /></ListItemIcon>
          <ListItemText>Logout</ListItemText>
        </MenuItem>
      </Menu>

      {/* Notifications */}
      <Popover
        open={!!bellAnchor}
        anchorEl={bellAnchor}
        onClose={() => setBellAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { className: 'rc-notifications' } }}
      >
        <h3>Notifications</h3>
        {notifications.length === 0 ? (
          <p className="rc-muted">You&apos;re all caught up.</p>
        ) : (
          <ul>
            {notifications.map((n) => {
              const Icon = n.tone === 'warning' ? CircleAlert : n.tone === 'success' ? CircleCheck : Info;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setBellAnchor(null);
                      navigate(n.to);
                    }}
                  >
                    <span className={`rc-notifications__icon rc-notifications__icon--${n.tone}`}>
                      <Icon size={16} />
                    </span>
                    <span>
                      <strong>{n.title}</strong>
                      <small>{n.body}</small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Popover>
      <span className="rc-sr-only">{APP_CONFIG.brandName}</span>
    </div>
  );
}
