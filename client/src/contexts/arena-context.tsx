import React, { createContext, useContext, useState, ReactNode } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

// Arena state types
interface ArenaState {
  arenaSessionId: string | null;
  selectedItemWorld: any | null;
  selectedGUID: string | null;
  showSettingsNav: boolean;
  showSideNav: boolean;
  showListNav: boolean;
  showMainBody: boolean;
  externalURL: string | null;
  selectedEquipmentType: string | null;
}

interface ArenaContextValue extends ArenaState {
  setArenaSessionId: (sessionId: string | null) => void;
  setSelectedItemWorld: (world: any) => void;
  setSelectedGUID: (guid: string | null) => void;
  setShowSettingsNav: (show: boolean) => void;
  setShowSideNav: (show: boolean) => void;
  setShowListNav: (show: boolean) => void;
  setShowMainBody: (show: boolean) => void;
  setExternalURL: (url: string | null) => void;
  setSelectedEquipmentType: (type: string | null) => void;
  arenaLogin: (credentials: { email: string; password: string; workspaceId: string }) => Promise<any>;
  arenaLogout: () => Promise<void>;
  arenaGet: (endpoint: string) => Promise<any>;
  arenaPut: (endpoint: string, data: any) => Promise<any>;
  arenaPost: (endpoint: string, data: any) => Promise<any>;
  arenaDelete: (endpoint: string) => Promise<any>;
}

const ArenaContext = createContext<ArenaContextValue | undefined>(undefined);

interface ArenaProviderProps {
  children: ReactNode;
}

export function ArenaProvider({ children }: ArenaProviderProps) {
  const queryClient = useQueryClient();
  
  // Arena state - initialize from localStorage if available
  const [arenaSessionId, setArenaSessionId] = useState<string | null>(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const user = JSON.parse(storedUser);
        return user.arenaSessionId || null;
      } catch {
        return null;
      }
    }
    return null;
  });
  const [selectedItemWorld, setSelectedItemWorld] = useState<any | null>(null);
  const [selectedGUID, setSelectedGUID] = useState<string | null>(null);
  const [showSettingsNav, setShowSettingsNav] = useState(false);
  const [showSideNav, setShowSideNav] = useState(true);
  const [showListNav, setShowListNav] = useState(false);
  const [showMainBody, setShowMainBody] = useState(false);
  const [externalURL, setExternalURL] = useState<string | null>(null);
  const [selectedEquipmentType, setSelectedEquipmentType] = useState<string | null>(null);

  // Arena login mutation
  const arenaLoginMutation = useMutation({
    mutationFn: async (credentials: { email: string; password: string; workspaceId: string }) => {
      const response = await fetch('/api/arena/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(credentials),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Login failed');
      }

      const data = await response.json();
      setArenaSessionId(data.arenaSessionId);
      
      // Store Arena session info in localStorage for dashboard compatibility
      const arenaUser = {
        id: 'arena-user',
        name: 'Arena User',
        email: credentials.email,
        arenaSessionId: data.arenaSessionId
      };
      localStorage.setItem('user', JSON.stringify(arenaUser));
      
      return data;
    },
    onSuccess: () => {
      // Invalidate Arena-related queries
      queryClient.invalidateQueries({ queryKey: ['arena'] });
    },
  });

  // Arena logout mutation
  const arenaLogoutMutation = useMutation({
    mutationFn: async () => {
      if (!arenaSessionId) return;

      const response = await fetch('/api/arena/logout', {
        method: 'POST',
        headers: {
          'arena-session-id': arenaSessionId,
        },
      });

      if (!response.ok) {
        throw new Error('Logout failed');
      }

      setArenaSessionId(null);
      setSelectedItemWorld(null);
      setSelectedGUID(null);
      
      // Clear localStorage
      localStorage.removeItem('user');
    },
    onSuccess: () => {
      queryClient.clear();
    },
  });

  // Arena GET function
  const arenaGet = async (endpoint: string): Promise<any> => {
    if (!arenaSessionId) {
      throw new Error('No Arena session');
    }

    const response = await fetch(`/api/arena/get?endpoint=${encodeURIComponent(endpoint)}`, {
      method: 'GET',
      headers: {
        'arena-session-id': arenaSessionId,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Arena GET failed');
    }

    return response.json();
  };

  // Arena PUT function
  const arenaPut = async (endpoint: string, data: any): Promise<any> => {
    if (!arenaSessionId) {
      throw new Error('No Arena session');
    }

    const response = await fetch(`/api/arena/put?endpoint=${encodeURIComponent(endpoint)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'arena-session-id': arenaSessionId,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Arena PUT failed');
    }

    return response.json();
  };

  // Arena POST function
  const arenaPost = async (endpoint: string, data: any): Promise<any> => {
    if (!arenaSessionId) {
      throw new Error('No Arena session');
    }

    const response = await fetch(`/api/arena/post?endpoint=${encodeURIComponent(endpoint)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'arena-session-id': arenaSessionId,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json();
      console.log('Arena POST error response:', error);
      const errorMsg = error.errors?.[0]?.message || error.message || 'Arena POST failed';
      throw new Error(`${errorMsg} (Code: ${error.errors?.[0]?.code || 'unknown'})`);
    }

    return response.json();
  };

  // Arena DELETE function
  const arenaDelete = async (endpoint: string): Promise<any> => {
    if (!arenaSessionId) {
      throw new Error('No Arena session');
    }

    const response = await fetch(`/api/arena/delete?endpoint=${encodeURIComponent(endpoint)}`, {
      method: 'DELETE',
      headers: {
        'arena-session-id': arenaSessionId,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      console.log('Arena DELETE error response:', error);
      const errorMsg = error.errors?.[0]?.message || error.message || 'Arena DELETE failed';
      throw new Error(`${errorMsg} (Code: ${error.errors?.[0]?.code || 'unknown'})`);
    }

    return response.json();
  };

  const value: ArenaContextValue = {
    // State
    arenaSessionId,
    selectedItemWorld,
    selectedGUID,
    showSettingsNav,
    showSideNav,
    showListNav,
    showMainBody,
    externalURL,
    selectedEquipmentType,
    
    // Setters
    setArenaSessionId,
    setSelectedItemWorld,
    setSelectedGUID,
    setShowSettingsNav,
    setShowSideNav,
    setShowListNav,
    setShowMainBody,
    setExternalURL,
    setSelectedEquipmentType,
    
    // API functions
    arenaLogin: arenaLoginMutation.mutateAsync,
    arenaLogout: arenaLogoutMutation.mutateAsync,
    arenaGet,
    arenaPut,
    arenaPost,
    arenaDelete,
  };

  return (
    <ArenaContext.Provider value={value}>
      {children}
    </ArenaContext.Provider>
  );
}

export function useArena() {
  const context = useContext(ArenaContext);
  if (context === undefined) {
    throw new Error('useArena must be used within an ArenaProvider');
  }
  return context;
}

export default ArenaContext;