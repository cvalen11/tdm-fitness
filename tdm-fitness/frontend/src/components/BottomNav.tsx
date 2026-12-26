import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, Dumbbell, Scale, Syringe, Apple, TrendingUp } from "lucide-react";
import { getLeaveGuard } from "../lib/leaveGuard";

const links = [
  { to: "/", label: "Home", icon: LayoutDashboard, end: true },
  { to: "/workout/start", label: "Workout", icon: Dumbbell },
  { to: "/progressions", label: "Progressions", icon: TrendingUp },
  { to: "/food", label: "Food", icon: Apple },
  { to: "/weight", label: "Weight", icon: Scale },
  { to: "/peptides", label: "Peptides", icon: Syringe },
];

export default function BottomNav() {
  const navigate = useNavigate();

  // A page with unsaved edits gets to save them before it's left.
  async function onNavigate(e: React.MouseEvent, to: string) {
    const guard = getLeaveGuard();
    if (!guard || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    if (await guard()) navigate(to);
  }

  return (
    <nav aria-label="Main" className="fixed bottom-0 left-0 right-0 z-20 border-t border-graphite-700 bg-graphite-900/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-lg justify-around">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={(e) => onNavigate(e, to)}
            className={({ isActive }) =>
              `flex flex-auto flex-col items-center gap-1 py-2.5 text-xs transition-colors ${
                isActive ? "text-iron-400" : "text-chalk-500"
              }`
            }
          >
            <Icon size={22} strokeWidth={2} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
