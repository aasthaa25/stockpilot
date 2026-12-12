import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight, Bell, Boxes, History, LayoutDashboard, LogOut, Menu, Package, Search, ShieldCheck, Users, Warehouse, X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import { can, ROLE_LABELS } from '../../lib/permissions';
import { initials } from '../../lib/format';

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 px-2">
      <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg shadow-blue-900/40">
        <Boxes className="size-5 text-white" />
      </div>
      <div>
        <p className="text-[15px] leading-tight font-semibold text-white">StockPilot</p>
        <p className="text-[11px] leading-tight text-navy-300">Inventory Cloud</p>
      </div>
    </Link>
  );
}

function NavItem({ to, icon: Icon, label, badge, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
          isActive ? 'bg-white/10 text-white shadow-inner shadow-white/5' : 'text-navy-200 hover:bg-white/5 hover:text-white'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={`size-[18px] ${isActive ? 'text-blue-400' : 'text-navy-300 group-hover:text-navy-100'}`} />
          <span className="flex-1">{label}</span>
          {badge > 0 && (
            <span className="tabular rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] leading-none font-semibold text-white">{badge}</span>
          )}
        </>
      )}
    </NavLink>
  );
}

function Sidebar({ alertCount, onNavigate }) {
  const { user, logout } = useAuth();
  return (
    <div className="flex h-full flex-col bg-navy-950 px-3 py-5">
      <Logo />
      <nav className="mt-8 flex-1 space-y-6 overflow-y-auto" onClick={onNavigate}>
        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-navy-400 uppercase">Overview</p>
          <div className="space-y-0.5">
            <NavItem to="/" end icon={LayoutDashboard} label="Dashboard" />
            <NavItem to="/alerts" icon={Bell} label="Stock alerts" badge={alertCount} />
          </div>
        </div>
        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-navy-400 uppercase">Inventory</p>
          <div className="space-y-0.5">
            <NavItem to="/products" icon={Package} label="Products" />
            <NavItem to="/warehouses" icon={Warehouse} label="Warehouses" />
            <NavItem to="/inventory" icon={ArrowLeftRight} label="Stock operations" />
            <NavItem to="/movements" icon={History} label="Movement ledger" />
          </div>
        </div>
        {can.manageUsers(user?.role) && (
          <div>
            <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-navy-400 uppercase">Administration</p>
            <NavItem to="/users" icon={Users} label="Users & roles" />
          </div>
        )}
      </nav>
      <div className="mt-4 rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">{initials(user?.name)}</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user?.name}</p>
            <p className="flex items-center gap-1 text-xs text-navy-300">
              <ShieldCheck className="size-3" /> {ROLE_LABELS[user?.role]}
            </p>
          </div>
          <button onClick={logout} className="rounded-lg p-2 text-navy-300 hover:bg-white/10 hover:text-white" title="Sign out" aria-label="Sign out">
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function GlobalSearch() {
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  return (
    <form
      className="relative hidden w-full max-w-md md:block"
      onSubmit={(e) => {
        e.preventDefault();
        navigate(`/products?search=${encodeURIComponent(q.trim())}`);
        setQ('');
      }}
    >
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search products by name or SKU…"
        aria-label="Search products"
        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
      />
    </form>
  );
}

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { data: alerts, meta, refetch } = useApi('/alerts', {}, { refreshOnStockChange: true });
  const alertCount = meta ? meta.lowStock + meta.outOfStock : 0;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <Sidebar alertCount={alertCount} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative h-full w-72 animate-slide-in">
            <Sidebar alertCount={alertCount} />
            <button onClick={() => setMobileOpen(false)} className="absolute top-5 -right-12 rounded-lg bg-white/10 p-2 text-white" aria-label="Close menu">
              <X className="size-5" />
            </button>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-slate-200 bg-white/85 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-2">
            <Link
              to="/alerts"
              onClick={refetch}
              className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              aria-label={`${alertCount} stock alerts`}
              title={alerts?.length ? `${alertCount} products need attention` : 'No stock alerts'}
            >
              <Bell className="size-5" />
              {alertCount > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-red-500 ring-2 ring-white" />}
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
