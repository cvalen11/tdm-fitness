import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import AuthGate from "./components/AuthGate";
import BottomNav from "./components/BottomNav";
import Dashboard from "./pages/Dashboard";
import StartWorkout from "./pages/StartWorkout";
import WorkoutView from "./pages/WorkoutView";
import ExerciseLibrary from "./pages/ExerciseLibrary";
import ExerciseDetail from "./pages/ExerciseDetail";
import CardioDetail from "./pages/CardioDetail";
import Progressions from "./pages/Progressions";
import PRs from "./pages/PRs";
import Weight from "./pages/Weight";
import Import from "./pages/Import";
import Food from "./pages/Food";
import NutritionGoals from "./pages/NutritionGoals";
import WorkoutSummary from "./pages/WorkoutSummary";
import Progress from "./pages/Progress";
import YearReview from "./pages/YearReview";
import Settings from "./pages/Settings";
import ChangePassword from "./pages/ChangePassword";
import People from "./pages/People";
import Peptides from "./pages/Peptides";
import PeptideCalculator from "./pages/PeptideCalculator";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-graphite-950">
        <AuthGate>
          <main>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/workout/start" element={<StartWorkout />} />
              <Route path="/workout/:id" element={<WorkoutView />} />
              <Route path="/workout/:id/summary" element={<WorkoutSummary />} />
              <Route path="/progress" element={<Progress />} />
              <Route path="/year/:year" element={<YearReview />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/settings/password" element={<ChangePassword />} />
              <Route path="/settings/people" element={<People />} />
              <Route path="/history" element={<Navigate to="/workout/start#past" replace />} />
              <Route path="/exercises" element={<ExerciseLibrary />} />
              <Route path="/exercises/:id" element={<ExerciseDetail />} />
              <Route path="/progressions" element={<Progressions />} />
              <Route path="/progressions/cardio/:activity" element={<CardioDetail />} />
              <Route path="/prs" element={<PRs />} />
              <Route path="/weight" element={<Weight />} />
              <Route path="/import" element={<Import />} />
              <Route path="/food" element={<Food />} />
              <Route path="/food/goals" element={<NutritionGoals />} />
              <Route path="/peptides" element={<Peptides />} />
              <Route path="/peptides/calculator" element={<PeptideCalculator />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
          <BottomNav />
        </AuthGate>
      </div>
    </BrowserRouter>
  );
}
