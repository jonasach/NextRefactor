import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ArenaProvider } from "@/contexts/arena-context";
import { ThemeProvider } from "@/contexts/theme-context";
import ArenaLogin from "@/pages/arena-login";
import Dashboard from "@/pages/dashboard";
import { MobileCalendar } from "@/pages/mobile-calendar";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/mobile-calendar" component={MobileCalendar} />
      <Route path="/login" component={ArenaLogin} />
      <Route path="/arena-login" component={ArenaLogin} />
      <Route path="/" component={ArenaLogin} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ArenaProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </ArenaProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
