/**
 * Контекст выбранного животного — используется для переключения
 * между животными на страницах веса, анализов, дашборда.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const STORAGE_KEY = "cat_health_selected_animal";

interface AnimalCtx {
  selectedAnimalId: number | null;
  setSelectedAnimalId: (id: number | null) => void;
}

const Ctx = createContext<AnimalCtx>({
  selectedAnimalId: null,
  setSelectedAnimalId: () => {},
});

export function AnimalProvider({ children }: { children: ReactNode }) {
  const [selectedAnimalId, setId] = useState<number | null>(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? Number(raw) : null;
  });

  useEffect(() => {
    if (selectedAnimalId !== null) {
      localStorage.setItem(STORAGE_KEY, String(selectedAnimalId));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [selectedAnimalId]);

  return (
    <Ctx.Provider value={{ selectedAnimalId, setSelectedAnimalId: setId }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSelectedAnimal() {
  return useContext(Ctx);
}
