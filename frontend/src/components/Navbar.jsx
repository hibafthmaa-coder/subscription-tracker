import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <header className="topbar">
      <NavLink to="/" className="brand" onClick={() => setMenuOpen(false)}>
        <span className="brand-badge">
          <Sparkles size={18} />
        </span>
        <span>SubTrack</span>
      </NavLink>

      <nav className={`nav-links ${menuOpen ? 'open' : ''}`}>
        <NavLink to="/" end className="nav-link" onClick={() => setMenuOpen(false)}>
          Dashboard
        </NavLink>
        <NavLink to="/subscriptions" className="nav-link" onClick={() => setMenuOpen(false)}>
          My Subscriptions
        </NavLink>
        <NavLink to="/analytics" className="nav-link" onClick={() => setMenuOpen(false)}>
          Analytics
        </NavLink>
        <NavLink to="/payments" className="nav-link" onClick={() => setMenuOpen(false)}>
          Payments
        </NavLink>
        <NavLink to="/history" className="nav-link" onClick={() => setMenuOpen(false)}>
          History
        </NavLink>
      </nav>

      <div className="topbar-actions">
        {user && <span className="user-chip">{user.name}</span>}
        <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
          <LogOut size={15} />
          Logout
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm mobile-menu-btn"
          aria-label="Toggle navigation"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>
    </header>
  );
}
