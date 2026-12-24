"use client";

import { useEffect, useState } from "react";
import { Provider } from "react-redux";
import { makeStore, type AppStore } from "./index";
import { fetchStudioData, setUser, type StudioUser } from "./studioSlice";

export function StoreProvider({
  initialUser = null,
  children,
}: {
  initialUser?: StudioUser | null;
  children: React.ReactNode;
}) {
  const [store] = useState<AppStore>(() => {
    const s = makeStore();
    s.dispatch(setUser(initialUser));
    return s;
  });

  const initialEmail = initialUser?.email ?? null;
  useEffect(() => {
    if (initialEmail && !store.getState().studio.initialized) {
      store.dispatch(fetchStudioData());
    }
  }, [initialEmail, store]);

  return <Provider store={store}>{children}</Provider>;
}
