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
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'rgba(248, 246, 241, 0.94)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:flex-nowrap sm:gap-8 sm:px-6">
        {/* Brand mark with circular needle-and-thread motif */}
        <button
          type="button"
          onClick={() => onRoleChange('customer')}
          className="flex min-h-[40px] shrink-0 items-center gap-2.5 rounded-lg text-left transition-opacity hover:opacity-85"
          aria-label="ReWear Loop home"
        >
          <svg
            width="34"
            height="34"
            viewBox="0 0 36 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="shrink-0"
          >
            {/* Outer warm off-white circle with sage stitch ring */}
            <circle cx="18" cy="18" r="16.5" fill="#F8F6F1" stroke="#3B5D47" strokeWidth="1.5" />
            {/* Circular looping thread in terracotta */}
            <path
              d="M27.5 18C27.5 23.2467 23.2467 27.5 18 27.5C12.7533 27.5 8.5 23.2467 8.5 18C8.5 12.7533 12.7533 8.5 18 8.5C21.1 8.5 23.85 9.98 25.58 12.28"
              stroke="#AD462B"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeDasharray="3.5 2.5"
            />
            {/* Diagonal sewing needle */}
            <path
              d="M12.5 23.5L24.2 11.8"
              stroke="#1F2421"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Needle eye */}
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
            {/* Thread loop emerging through needle eye */}
            <path
              d="M23.5 12.5C26 10.5 28.5 13 27.5 18"
              stroke="#AD462B"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <span
            className="font-display whitespace-nowrap text-lg font-semibold tracking-tight sm:text-xl"
            style={{ color: 'var(--ink-primary)' }}
          >
            ReWear Loop
          </span>
        </button>

        {/* 3-Way Role Switcher Pill */}
        <nav
          aria-label="Switch workspace role"
          role="tablist"
          className="inline-flex w-full items-center justify-between rounded-full border p-1 sm:w-auto sm:justify-start"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-hairline)',
          }}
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
                className="min-h-[38px] flex-1 cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 sm:flex-initial sm:px-4 sm:text-sm"
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--terracotta)',
                        color: '#ffffff',
                        boxShadow: '0 1px 2px rgba(31, 36, 33, 0.14)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        color: 'var(--ink-secondary)',
                      }
                }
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
