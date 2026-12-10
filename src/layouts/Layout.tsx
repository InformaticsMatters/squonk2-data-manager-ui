import { Activity, type ReactNode, useState } from "react";

import { Box, LinearProgress, NoSsr, useMediaQuery, useTheme } from "@mui/material";
import { useAtomValue } from "jotai";
import dynamic from "next/dynamic";

import { CookiesBanner } from "../components/legal/CookiesBanner";
import { useIsTransitioning } from "../hooks/useIsTransitioning";
import { authClient } from "../lib/auth-client";
import { eventStreamSidebarOpenAtom, WIDE_DESKTOP_SIDEBAR_WIDTH } from "../state/eventStream";
import { Footer } from "./Footer";
import Header from "./Header";
import { RoleBanner } from "./RoleBanner";

/**
 * The event stream belongs to the chrome, not to a branch beneath it: mounted once per page load, a
 * signed-in caller is connected on every page — Home and the documentation included — and the
 * connection survives a workspace change, a section change, a family crash, and crossing between a
 * public page and a workspace. It opens nothing until a session gives the caller an account server
 * role, and its requests wait for the API clients' token like every other.
 */
const EventStream = dynamic(
  () => import("../components/eventStream/EventStream").then((module) => module.EventStream),
  { ssr: false },
);

const EventStreamSidebar = dynamic(
  () =>
    import("../components/eventStream/EventStreamSidebar").then(
      (module) => module.EventStreamSidebar,
    ),
  { ssr: false },
);

/**
 * Mounts the live event stream once a caller has a session, and keeps it mounted while the session
 * store re-checks across navigations so an active WebSocket is never torn down mid-transition.
 * Signed-out visitors on Home and Documentation never download the EventStream or protobuf chunks.
 */
const AuthenticatedEventStream = () => {
  const { data: session, isPending } = authClient.useSession();
  const [hasSession, setHasSession] = useState(false);

  if (!isPending && hasSession !== !!session) {
    setHasSession(!!session);
  }

  return hasSession ? <EventStream /> : null;
};

export interface LayoutProps {
  children: ReactNode;
}

// Wow this layout was a lot trickier than I expected!
// I had to use floats to get the sidebar to behave properly with sticky positioning

const Layout = ({ children }: LayoutProps) => {
  const isTransitioning = useIsTransitioning(false);
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const isEventSidebarOpen = useAtomValue(eventStreamSidebarOpenAtom);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <AuthenticatedEventStream />
      <Box sx={{ zIndex: 1, displayPrint: "none" }}>
        <Header />
      </Box>
      {/* Its own flex item: the header's and the footer's contexts are both zIndex 1, so a banner
          inside either is clamped to it and the later sibling paints over it. */}
      <Box sx={{ zIndex: 2, displayPrint: "none" }}>
        <RoleBanner />
      </Box>
      {/* Reserve space for the LinearProgress to avoid layout shift */}
      <Box sx={{ minHeight: 4 }}>
        <Activity mode={isTransitioning ? "visible" : "hidden"}>
          <LinearProgress sx={{ zIndex: 1 }} />
        </Activity>
      </Box>
      <Box sx={{ position: "relative", overflow: "visible" }}>
        <Box
          component="main"
          sx={{
            paddingY: 2,
            width: `calc(calc(100vw - (100vw - 100%)) - ${isEventSidebarOpen ? WIDE_DESKTOP_SIDEBAR_WIDTH : 0}px)`,
            float: "left",
          }}
        >
          <div>{children}</div>
        </Box>

        <Activity mode={isDesktop && isEventSidebarOpen ? "visible" : "hidden"}>
          <Box
            component="aside"
            id="my_sticky"
            sx={{
              float: "right",
              width: WIDE_DESKTOP_SIDEBAR_WIDTH,
              position: "sticky",
              top: 0,
              marginTop: "-4px",
              // zIndex: -1,
            }}
          >
            {isDesktop && isEventSidebarOpen ? <EventStreamSidebar /> : null}
          </Box>
        </Activity>

        {/* Clear float to maintain container height */}
        {!!isDesktop && !!isEventSidebarOpen && <Box sx={{ clear: "both" }} />}
      </Box>

      <Box sx={{ zIndex: 1, marginTop: "auto", displayPrint: "none" }}>
        <Footer />
      </Box>
      <NoSsr>
        <CookiesBanner />
      </NoSsr>
    </Box>
  );
};

export default Layout;
