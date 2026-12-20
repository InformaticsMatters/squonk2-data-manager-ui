import { type CSSProperties, type ReactNode } from "react";

import { Alert, type AlertColor } from "@mui/material";
import { toast, Toaster } from "sonner";

/**
 * The only module that knows notifications are drawn by Sonner. Everything else speaks in regions
 * and notices, so replacing the library means rewriting this file and nothing outside it.
 */

export type Region = "event-notices" | "feedback";

export type NoticeId = number | string;

export interface Notice {
  content: ReactNode;
  /** Milliseconds the notice stays on screen. */
  duration: number;
  /** `false` for content that carries its own icon in place of the severity's. */
  icon?: false;
  /** Showing a notice with the id of one still on screen replaces it in place. */
  id?: NoticeId;
  /** Called when the reader dismisses the notice, not when it times out or is replaced. */
  onDismiss?: () => void;
  severity: AlertColor;
}

const WIDTH = "400px";

export const showNotice = (
  region: Region,
  { content, duration, icon, id, onDismiss, severity }: Notice,
) =>
  toast.custom(
    (toastId) => (
      <Alert
        icon={icon}
        severity={severity}
        sx={{
          bgcolor: "background.paper",
          width: "var(--width)",
          // Sonner's own narrow-screen width only applies to the toasts it styles itself.
          maxWidth: "calc(100vw - 32px)",
          "& .MuiAlert-message": { flexGrow: 1 },
        }}
        variant="outlined"
        onClose={() => toast.dismiss(toastId)}
      >
        {content}
      </Alert>
    ),
    { duration, id, onDismiss, toasterId: region },
  );

export const dismissNotice = (id: NoticeId) => toast.dismiss(id);

const regionStyle = { "--width": WIDTH } as CSSProperties;

/** Both corners notifications appear in. Mounted once, inside the providers a notice renders with. */
export const NotificationRegions = () => (
  <>
    <Toaster
      containerAriaLabel="Feedback"
      hotkey={["altKey", "KeyT"]}
      id="feedback"
      position="bottom-left"
      style={regionStyle}
    />
    <Toaster
      containerAriaLabel="Event notices"
      hotkey={["altKey", "shiftKey", "KeyT"]}
      id="event-notices"
      position="bottom-right"
      style={regionStyle}
    />
  </>
);
