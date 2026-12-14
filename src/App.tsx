import React, { useEffect } from "react";
import AppRoutes from "./routes";
import useHttp from "@/hooks/useHttp";
import axios from "@/utils/helpers/common/axios.config";

function App() {
  const { configureHeaders, configureInterceptors } = useHttp();

  useEffect(() => {
    const requestId = configureHeaders();
    const responseId = configureInterceptors();
    return () => {
      axios.interceptors.request.eject(requestId);
      axios.interceptors.response.eject(responseId);
    };
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  return <AppRoutes />;
}

export default App;
