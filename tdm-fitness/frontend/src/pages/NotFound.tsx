import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="p-6 pt-16 text-center">
      <h1 className="text-xl font-bold text-chalk-100">Page not found</h1>
      <p className="mt-1 text-chalk-500">That address doesn't exist.</p>
      <Link to="/" className="btn-primary mt-6 block w-full">
        Go to the dashboard
      </Link>
    </div>
  );
}
