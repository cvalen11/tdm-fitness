import { BrowserRouter, Routes, Route } from "react-router-dom";
import BottomNav from "./components/BottomNav";
import Dashboard from "./pages/Dashboard";
import StartWorkout from "./pages/StartWorkout";
import WorkoutView from "./pages/WorkoutView";
import History from "./pages/History";
import ExerciseLibrary from "./pages/ExerciseLibrary";
import ExerciseDetail from "./pages/ExerciseDetail";
import PRs from "./pages/PRs";
import Weight from "./pages/Weight";
import Import from "./pages/Import";

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-graphite-950">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/workout/start" element={<StartWorkout />} />
          <Route path="/workout/:id" element={<WorkoutView />} />
          <Route path="/history" element={<History />} />
          <Route path="/exercises" element={<ExerciseLibrary />} />
          <Route path="/exercises/:id" element={<ExerciseDetail />} />
          <Route path="/prs" element={<PRs />} />
          <Route path="/weight" element={<Weight />} />
          <Route path="/import" element={<Import />} />
        </Routes>
        <BottomNav />
      </div>
    </BrowserRouter>
  );
}
