import { NavLink } from "react-router-dom";
import { LayoutDashboard, Dumbbell, History, Scale, Library, Apple } from "lucide-react";

const links = [
  { to: "/", label: "Home", icon: LayoutDashboard, end: true },
  { to: "/workout/start", label: "Workout", icon: Dumbbell },
  { to: "/food", label: "Food", icon: Apple },
  { to: "/history", label: "History", icon: History },
  { to: "/weight", label: "Weight", icon: Scale },
  { to: "/exercises", label: "Library", icon: Library },
];

export default function BottomNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-20 border-t border-graphite-700 bg-graphite-900/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-lg justify-around">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-1 py-2.5 text-xs transition-colors ${
                isActive ? "text-iron-400" : "text-chalk-500"
              }`
            }
          >
            <Icon size={22} strokeWidth={2} />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
