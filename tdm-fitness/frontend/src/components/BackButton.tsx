import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function BackButton() {
  const navigate = useNavigate();
  return (
    <button onClick={() => navigate(-1)} className="-ml-2 mb-2 flex h-11 items-center gap-1 px-2 text-chalk-500">
      <ArrowLeft size={18} aria-hidden="true" />
      Back
    </button>
  );
}
