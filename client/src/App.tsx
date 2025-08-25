import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ArenaProvider } from "@/contexts/arena-context";
import Login from "@/pages/login";
import ArenaLogin from "@/pages/arena-login";
import Dashboard from "@/pages/dashboard";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/arena-login" component={ArenaLogin} />
      <Route path="/" component={Dashboard} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ArenaProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ArenaProvider>
    </QueryClientProvider>
  );
}

export default App;
