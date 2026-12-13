import { AppRole } from '../types';

interface NavbarProps {
  activeRole: AppRole;
  onRoleChange: (role: AppRole) => void;
}

const ROLES: { id: AppRole; label: string }[] = [
  { id: 'customer', label: 'Customer' },
  { id: 'tailor', label: 'Tailor' },
  { id: 'admin', label: 'Admin Impact' },
];

export function Navbar({ activeRole, onRoleChange }: NavbarProps) {
  return (
    <header className="site-header">
      <div className="navbar">
        {/* Brand mark with circular needle-and-thread motif */}
        <button
          type="button"
          onClick={() => onRoleChange('customer')}
          className="brand-btn"
          aria-label="ReWear Loop home"
        >
          <svg
            width="34"
            height="34"
            viewBox="0 0 36 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <circle cx="18" cy="18" r="16.5" fill="#F8F6F1" stroke="#3B5D47" strokeWidth="1.5" />
            <path
              d="M27.5 18C27.5 23.2467 23.2467 27.5 18 27.5C12.7533 27.5 8.5 23.2467 8.5 18C8.5 12.7533 12.7533 8.5 18 8.5C21.1 8.5 23.85 9.98 25.58 12.28"
              stroke="#B85032"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeDasharray="3.5 2.5"
            />
            <path
              d="M12.5 23.5L24.2 11.8"
              stroke="#1F2421"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <ellipse
              cx="23"
              cy="13"
              rx="1.2"
              ry="2.2"
              transform="rotate(45 23 13)"
              fill="#F8F6F1"
              stroke="#1F2421"
              strokeWidth="1.2"
            />
            <path
              d="M23.5 12.5C26 10.5 28.5 13 27.5 18"
              stroke="#B85032"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <span className="brand-wordmark">ReWear Loop</span>
        </button>

        {/* Compact 3-Way Role Switcher Pill */}
        <nav
          aria-label="Switch workspace role"
          role="tablist"
          className="role-switcher"
        >
          {ROLES.map((role) => {
            const isActive = activeRole === role.id;
            return (
              <button
                key={role.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onRoleChange(role.id)}
                className={isActive ? 'role-btn is-active' : 'role-btn'}
              >
                {role.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
