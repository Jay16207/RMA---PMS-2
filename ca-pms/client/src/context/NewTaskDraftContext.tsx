import React, { createContext, useCallback, useContext, useState } from 'react';
import { ClientItem } from '../types/api';

interface NewTaskDraftContextValue {
  selectedClients: ClientItem[];
  setSelectedClients: React.Dispatch<React.SetStateAction<ClientItem[]>>;
  clearDraft: () => void;
}

const NewTaskDraftContext = createContext<NewTaskDraftContextValue | undefined>(undefined);

export function NewTaskDraftProvider({ children }: { children: React.ReactNode }) {
  const [selectedClients, setSelectedClients] = useState<ClientItem[]>([]);

  const clearDraft = useCallback(() => {
    setSelectedClients([]);
  }, []);

  return (
    <NewTaskDraftContext.Provider
      value={{ selectedClients, setSelectedClients, clearDraft }}
    >
      {children}
    </NewTaskDraftContext.Provider>
  );
}

export function useNewTaskDraft(): NewTaskDraftContextValue {
  const ctx = useContext(NewTaskDraftContext);
  if (!ctx) {
    throw new Error('useNewTaskDraft must be used inside NewTaskDraftProvider');
  }
  return ctx;
}
