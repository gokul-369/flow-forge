"use client";

import { useEffect, useRef } from "react";
import { Provider } from "react-redux";
import { store } from "./index";
import { fetchStudioData, setUser, type StudioUser } from "./studioSlice";

function StudioBootstrap({
  initialUser,
  children,
}: {
  initialUser: StudioUser | null;
  children: React.ReactNode;
}) {
  const hydratedRef = useRef(false);
  if (!hydratedRef.current) {
    hydratedRef.current = true;
    const state = store.getState().studio;
    if (!state.authChecked) {
      store.dispatch(setUser(initialUser));
    }
  }

  useEffect(() => {
    if (initialUser) {
      store.dispatch(fetchStudioData());
    }
  }, [initialUser]);

  return <>{children}</>;
}

export function StoreProvider({
  initialUser = null,
  children,
}: {
  initialUser?: StudioUser | null;
  children: React.ReactNode;
}) {
  return (
    <Provider store={store}>
      <StudioBootstrap initialUser={initialUser}>{children}</StudioBootstrap>
    </Provider>
  );
}
