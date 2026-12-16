import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { EventHubMark } from "@/components/EventHubMark";

const Index = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("@EventHub:token");
    if (token) {
      navigate("/dashboard", { replace: true });
    } else {
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-eventhub-background">
      <div className="text-center">
        <h1 className="mb-4"><EventHubMark symbolClassName="size-12" wordClassName="text-4xl" /></h1>
        <p className="text-xl text-gray-600">Carregando...</p>
      </div>
    </div>
  );
};

export default Index;
