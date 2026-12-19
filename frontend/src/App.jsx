import React from "react";
import { AppProvider, useApp } from "./context/AppContext";
import { AppShell } from "./components/AppShell";
import { DemoAuthScreen } from "./components/DemoAuth";
import { ModeSelectScreen, SplashScreen } from "./components/SplashAndMode";
import { AboutPage } from "./pages/AboutPage";
import { BanksPage } from "./pages/BanksPage";
import { CalculatorsPage } from "./pages/CalculatorsPage";
import { ChatPage } from "./pages/ChatPage";
import { DashboardPage } from "./pages/DashboardPage";
import { FraudPage } from "./pages/FraudPage";
import { HomePage } from "./pages/HomePage";
import { KycPage } from "./pages/KycPage";
import { SchemesPage } from "./pages/SchemesPage";
import { SecurityPage } from "./pages/SecurityPage";
import { TipsPage } from "./pages/TipsPage";

function SaathiRouter() {
  const { stage, route } = useApp();

  if (stage === "splash") return <SplashScreen />;
  if (stage === "mode_select") return <ModeSelectScreen />;
  if (stage === "auth") return <DemoAuthScreen />;

  const renderPage = () => {
    switch (route) {
      case "schemes":
        return <SchemesPage />;
      case "calculators":
        return <CalculatorsPage />;
      case "kyc":
        return <KycPage />;
      case "banks":
        return <BanksPage />;
      case "fraud":
        return <FraudPage />;
      case "security":
        return <SecurityPage />;
      case "tips":
        return <TipsPage />;
      case "chat":
        return <ChatPage />;
      case "dashboard":
        return <DashboardPage />;
      case "about":
        return <AboutPage />;
      case "home":
      default:
        return <HomePage />;
    }
  };

  return <AppShell>{renderPage()}</AppShell>;
}

export default function App() {
  return (
    <AppProvider>
      <SaathiRouter />
    </AppProvider>
  );
}
