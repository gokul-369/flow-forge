"use client";

import { useEffect } from "react";
import { Provider } from "react-redux";
import { store } from "./index";
import { fetchStudioData } from "./studioSlice";

function StudioBootstrap({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    store.dispatch(fetchStudioData());
  }, []);

  return <>{children}</>;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <StudioBootstrap>{children}</StudioBootstrap>
    </Provider>
  );
}
